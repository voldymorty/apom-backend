const { Op } = require("sequelize");
const db = require("../../models");

/**
 * Normalizes grade string to valid Inventory enum ('A', 'B', 'C')
 */
function normalizeGrade(g) {
  if (!g) return "A";
  const cleaned = String(g).trim().replace(/^grade[\s_-]*/i, "").toUpperCase();
  return ["A", "B", "C"].includes(cleaned) ? cleaned : "A";
}

/**
 * Safely parses and normalizes grade breakdown from any representation:
 * - JSON string / double-stringified JSON
 * - Array of [{ grade, quantity_kg }] (handles variations like quantity, qty)
 * - Object mapping grades to quantities: { A: 100, B: 50, C: 30 } or { grade_a: 100, ... }
 */
function parseGradeBreakdown(raw) {
  if (!raw) return [];
  let val = raw;
  while (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (parsed === val) break;
      val = parsed;
    } catch (e) {
      break;
    }
  }

  if (Array.isArray(val)) {
    const list = [];
    for (const item of val) {
      if (!item || typeof item !== "object") continue;
      const rawGrade = item.grade || item.crop_grade || item.grade_name;
      const g = normalizeGrade(rawGrade);
      const q = parseFloat(
        item.quantity_kg !== undefined
          ? item.quantity_kg
          : item.quantity !== undefined
          ? item.quantity
          : item.qty !== undefined
          ? item.qty
          : 0
      );
      if (!isNaN(q) && q > 0) {
        list.push({ grade: g, quantity_kg: parseFloat(q.toFixed(2)) });
      }
    }
    if (list.length > 0) return list;
  }

  if (val && typeof val === "object" && !Array.isArray(val)) {
    const list = [];
    for (const [k, v] of Object.entries(val)) {
      const g = normalizeGrade(k);
      const q = parseFloat(v);
      if (!isNaN(q) && q > 0) {
        list.push({ grade: g, quantity_kg: parseFloat(q.toFixed(2)) });
      }
    }
    if (list.length > 0) return list;
  }

  return [];
}

/**
 * Extracts grade splits for a procurement item with hierarchical fallbacks
 */
function extractGradeSplitsForItem(item, reqItems, taskSettlementItems) {
  // 1. Check if client explicitly submitted items with splits in request body
  if (Array.isArray(reqItems) && reqItems.length > 0) {
    const reqItem = reqItems.find(
      (ri) =>
        (ri.item_id && Number(ri.item_id) === Number(item.item_id)) ||
        (ri.procurement_item_id && Number(ri.procurement_item_id) === Number(item.item_id)) ||
        (ri.product_id && Number(ri.product_id) === Number(item.product_id))
    );
    if (reqItem) {
      const fromReq = parseGradeBreakdown(reqItem.grade_breakdown || reqItem.splits);
      if (fromReq.length > 0) return fromReq;

      const ga = parseFloat(reqItem.grade_a_quantity_kg || 0);
      const gb = parseFloat(reqItem.grade_b_quantity_kg || 0);
      const gc = parseFloat(reqItem.grade_c_quantity_kg || 0);
      if (ga > 0 || gb > 0 || gc > 0) {
        const fromGrades = [];
        if (ga > 0) fromGrades.push({ grade: "A", quantity_kg: ga });
        if (gb > 0) fromGrades.push({ grade: "B", quantity_kg: gb });
        if (gc > 0) fromGrades.push({ grade: "C", quantity_kg: gc });
        return fromGrades;
      }
    }
  }

  // 2. Parse grade_breakdown from procurement item
  const fromItem = parseGradeBreakdown(item.grade_breakdown);
  if (fromItem.length > 0) return fromItem;

  // 3. Check individual grade quantity fields on item
  const ga = parseFloat(item.grade_a_quantity_kg || 0);
  const gb = parseFloat(item.grade_b_quantity_kg || 0);
  const gc = parseFloat(item.grade_c_quantity_kg || 0);
  if (ga > 0 || gb > 0 || gc > 0) {
    const fromGrades = [];
    if (ga > 0) fromGrades.push({ grade: "A", quantity_kg: ga });
    if (gb > 0) fromGrades.push({ grade: "B", quantity_kg: gb });
    if (gc > 0) fromGrades.push({ grade: "C", quantity_kg: gc });
    return fromGrades;
  }

  // 4. Check settlement_items if settlement happened prior to inventory release
  if (Array.isArray(taskSettlementItems) && taskSettlementItems.length > 0) {
    const matchedSettlements = taskSettlementItems.filter(
      (si) =>
        (si.procurement_item_id && Number(si.procurement_item_id) === Number(item.item_id)) ||
        (si.product_id && Number(si.product_id) === Number(item.product_id))
    );
    if (matchedSettlements.length > 0) {
      const fromSettlement = matchedSettlements
        .map((si) => ({
          grade: normalizeGrade(si.grade),
          quantity_kg: parseFloat(si.settled_quantity_kg || si.quantity_kg || 0),
        }))
        .filter((s) => s.quantity_kg > 0);
      if (fromSettlement.length > 0) return fromSettlement;
    }
  }

  // 5. Fallback: single grade with accepted_quantity_kg
  const defaultGrade = normalizeGrade(item.grade || "A");
  const acceptedQty = parseFloat(item.accepted_quantity_kg || 0);
  return [{ grade: defaultGrade, quantity_kg: acceptedQty }];
}

/**
 * GET /api/admin/product-holding
 * List finalized procurements with holding and payment status
 */
exports.listProductHolding = async (req, res) => {
  try {
    const { status = "all", payment_status = "all", page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    const where = {
      delivery_type: "pickup",
      procurement_status: "finalized",
    };

    if (status === "holding") {
      where.holding_status = "holding";
    } else if (status === "released") {
      where.holding_status = "released";
    }

    if (payment_status === "unpaid") {
      where.payment_status = "unpaid";
    } else if (payment_status === "paid" || payment_status === "fully_paid") {
      where.payment_status = { [Op.in]: ["paid", "fully_paid"] };
    }

    const { count, rows } = await db.PickupDelivery.findAndCountAll({
      where,
      include: [
        {
          model: db.Farmer,
          as: "farmer",
          attributes: ["farmer_id", "full_name", "user_id"],
          include: [{ model: db.User, as: "user", attributes: ["mobile_number"] }],
        },
        {
          model: db.ProcurementItem,
          as: "items",
          include: [{ model: db.Product, as: "product", attributes: ["product_id", "product_name", "unit"] }],
        },
        {
          model: db.SettlementItem,
          as: "settlement_items",
        },
        {
          model: db.ProcurementInventoryRelease,
          as: "inventory_releases",
          include: [{ model: db.Inventory, as: "inventory" }],
        },
      ],
      order: [["procurement_finalized_at", "DESC"]],
      limit: limitNum,
      offset,
      distinct: true,
    });

    // Format rows to ensure parsed grade_breakdown and grade quantities are populated
    const formattedOrders = rows.map((row) => {
      const task = row.toJSON ? row.toJSON() : row;
      if (Array.isArray(task.items)) {
        task.items = task.items.map((it) => {
          const splits = parseGradeBreakdown(it.grade_breakdown);
          const getQty = (g) => {
            const found = splits.find((s) => s.grade === g);
            return found ? found.quantity_kg : 0;
          };
          return {
            ...it,
            grade_breakdown: splits.length > 0 ? splits : it.grade_breakdown,
            grade_a_quantity_kg:
              splits.length > 0
                ? getQty("A")
                : it.grade_a_quantity_kg !== undefined && it.grade_a_quantity_kg !== null
                ? parseFloat(it.grade_a_quantity_kg)
                : 0,
            grade_b_quantity_kg:
              splits.length > 0
                ? getQty("B")
                : it.grade_b_quantity_kg !== undefined && it.grade_b_quantity_kg !== null
                ? parseFloat(it.grade_b_quantity_kg)
                : 0,
            grade_c_quantity_kg:
              splits.length > 0
                ? getQty("C")
                : it.grade_c_quantity_kg !== undefined && it.grade_c_quantity_kg !== null
                ? parseFloat(it.grade_c_quantity_kg)
                : 0,
          };
        });
      }
      return task;
    });

    return res.json({
      success: true,
      data: {
        holding_orders: formattedOrders,
        pagination: {
          total: count,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(count / limitNum),
        },
      },
    });
  } catch (err) {
    console.error("listProductHolding error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/**
 * POST /api/admin/product-holding/:delivery_id/release-inventory
 * Atomically release non-wasted stock to inventory with deduplication protection
 * Preserves original grade-wise quantities for each product
 */
exports.releaseInventory = async (req, res) => {
  const delivery_id = req.params.delivery_id || req.body.delivery_id;
  const t = await db.sequelize.transaction();

  try {
    const task = await db.PickupDelivery.findByPk(delivery_id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
      include: [
        {
          model: db.ProcurementItem,
          as: "items",
          include: [{ model: db.Product, as: "product" }],
        },
        {
          model: db.SettlementItem,
          as: "settlement_items",
        },
      ],
    });

    if (!task) {
      await t.rollback();
      return res.status(404).json({ success: false, message: "Procurement task not found" });
    }

    if (!task.is_procurement_locked || task.procurement_status !== "finalized") {
      await t.rollback();
      return res.status(400).json({ success: false, message: "Procurement must be finalized and locked before inventory release" });
    }

    if (task.holding_status === "released") {
      await t.rollback();
      return res.status(409).json({ success: false, message: "Stock has already been released to inventory for this order" });
    }

    // Verify no prior inventory release records exist for this order
    const priorReleasesCount = await db.ProcurementInventoryRelease.count({
      where: { delivery_id: task.delivery_id },
      transaction: t,
    });
    if (priorReleasesCount > 0) {
      await t.rollback();
      return res.status(409).json({ success: false, message: "Duplicate release rejected: stock already released for this order" });
    }

    if (!task.items || task.items.length === 0) {
      await t.rollback();
      return res.status(400).json({ success: false, message: "No procurement items found for this order" });
    }

    // ── Group and aggregate non-wasted quantities by (product_id, grade) ──
    const aggregatedSplits = {}; // key: `${product_id}_${grade}` -> total_kg
    for (const item of task.items) {
      const splits = extractGradeSplitsForItem(item, req.body.items, task.settlement_items);

      for (const split of splits) {
        const grade = normalizeGrade(split.grade);
        const qty = parseFloat(split.quantity_kg || 0);
        if (qty > 0) {
          const key = `${item.product_id}_${grade}`;
          aggregatedSplits[key] = parseFloat(((aggregatedSplits[key] || 0) + qty).toFixed(2));
        }
      }
    }

    if (Object.keys(aggregatedSplits).length === 0) {
      await t.rollback();
      return res.status(400).json({ success: false, message: "No non-zero grade quantities found to release" });
    }

    const releasedSummary = [];
    const now = new Date();

    for (const [key, qty] of Object.entries(aggregatedSplits)) {
      const [productIdStr, grade] = key.split("_");
      const productId = parseInt(productIdStr);

      let [inv] = await db.Inventory.findOrCreate({
        where: { product_id: productId, grade },
        defaults: {
          available_quantity_kg: 0,
          reserved_quantity_kg: 0,
          last_restocked_at: now,
        },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      const previousQty = parseFloat(inv.available_quantity_kg || 0);
      const newQty = parseFloat((previousQty + qty).toFixed(2));

      // ── Record release mapping per (delivery_id, inventory_id) ──
      await db.ProcurementInventoryRelease.create({
        delivery_id: task.delivery_id,
        inventory_id: inv.inventory_id,
        released_quantity_kg: qty,
        released_at: now,
        released_by: req.user.user_id,
      }, { transaction: t });

      // Update inventory stock for this specific grade
      await inv.update({
        available_quantity_kg: newQty,
        last_restocked_at: now,
      }, { transaction: t });

      // Create transaction log reflecting the exact grade
      await db.InventoryTransaction.create({
        inventory_id: inv.inventory_id,
        transaction_type: "stock_in",
        quantity_kg: qty,
        reference_type: "pickup",
        reference_id: task.delivery_id,
        previous_quantity: previousQty,
        new_quantity: newQty,
        performed_by: req.user.user_id,
        remarks: `Released from Holding Stage for pickup #${task.delivery_number} (Grade ${grade})`,
      }, { transaction: t });

      releasedSummary.push({
        product_id: productId,
        grade,
        released_quantity_kg: qty,
        new_available_quantity_kg: newQty,
      });
    }

    // Set holding status to released
    await task.update({
      holding_status: "released",
      inventory_released_at: now,
      inventory_released_by: req.user.user_id,
    }, { transaction: t });

    await t.commit();

    return res.status(200).json({
      success: true,
      message: "Inventory released successfully with grade preservation",
      data: {
        delivery_id: task.delivery_id,
        holding_status: "released",
        payment_status: task.payment_status,
        released_summary: releasedSummary,
      },
    });
  } catch (err) {
    await t.rollback();
    console.error("releaseInventory error:", err);
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ success: false, message: "Duplicate release rejected: stock already released for this order" });
    }
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

