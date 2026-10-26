const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");
const db = require("../../models");
const { generatePaymentReceiptPDF } = require("../../utils/pdfGenerator");
const { getPaymentReceiptPath, getTransactionProofPath } = require("../../utils/secureStorage");
const { sendNotification } = require("../../utils/notificationService");

/**
 * GET /api/admin/settlements
 * List finalized procurements for settlement
 */
exports.listSettlements = async (req, res) => {
  try {
    const { status = "all", search = "", page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    const where = {
      delivery_type: "pickup",
      procurement_status: "finalized",
    };

    if (status === "unpaid") {
      where.payment_status = "unpaid";
    } else if (status === "paid" || status === "fully_paid") {
      where.payment_status = { [Op.in]: ["paid", "fully_paid"] };
    }

    const { count, rows } = await db.PickupDelivery.findAndCountAll({
      where,
      include: [
        {
          model: db.Farmer,
          as: "farmer",
          attributes: ["farmer_id", "full_name", "user_id"],
          include: [
            { model: db.User, as: "user", attributes: ["mobile_number"] },
            { model: db.FarmerBankDetails, as: "bank_details" },
          ],
        },
        {
          model: db.ProcurementItem,
          as: "items",
          include: [{ model: db.Product, as: "product", attributes: ["product_id", "product_name", "unit"] }],
        },
        {
          model: db.SettlementItem,
          as: "settlement_items",
          include: [{ model: db.Product, as: "product", attributes: ["product_id", "product_name"] }],
        },
      ],
      order: [["procurement_finalized_at", "DESC"]],
      limit: limitNum,
      offset,
      distinct: true,
    });

    return res.json({
      success: true,
      data: {
        settlements: rows,
        pagination: {
          total: count,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(count / limitNum),
        },
      },
    });
  } catch (err) {
    console.error("listSettlements error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/**
 * GET /api/admin/settlements/:delivery_id
 * Get single settlement detail with finalized procurement items
 */
exports.getSettlementById = async (req, res) => {
  try {
    const { delivery_id } = req.params;
    const task = await db.PickupDelivery.findByPk(delivery_id, {
      include: [
        {
          model: db.Farmer,
          as: "farmer",
          include: [
            { model: db.User, as: "user", attributes: ["mobile_number"] },
            { model: db.FarmerBankDetails, as: "bank_details" },
          ],
        },
        {
          model: db.ProcurementItem,
          as: "items",
          include: [{ model: db.Product, as: "product", attributes: ["product_id", "product_name", "unit"] }],
        },
        {
          model: db.SettlementItem,
          as: "settlement_items",
          include: [{ model: db.Product, as: "product", attributes: ["product_id", "product_name"] }],
        },
        {
          model: db.User,
          as: "assigned_user",
          attributes: ["user_id", "mobile_number"],
        },
      ],
    });

    if (!task) {
      return res.status(404).json({ success: false, message: "Procurement task not found" });
    }

    return res.json({ success: true, data: task });
  } catch (err) {
    console.error("getSettlementById error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/**
 * POST /api/admin/settlements/:delivery_id/preview
 * Calculate payable amount without modifying database state
 */
exports.previewSettlementCalculation = async (req, res) => {
  try {
    const delivery_id = req.params.delivery_id || req.body.delivery_id;
    const rawPricing = req.body.grade_pricing || req.body.grade_rates;

    let grade_pricing = [];
    try {
      grade_pricing = typeof rawPricing === "string" ? JSON.parse(rawPricing) : rawPricing;
      if (!Array.isArray(grade_pricing) || grade_pricing.length === 0) {
        throw new Error("Empty grade_pricing array");
      }
    } catch (e) {
      return res.status(400).json({ success: false, message: "Valid grade_pricing array is required" });
    }

    const task = await db.PickupDelivery.findByPk(delivery_id, {
      include: [{ model: db.ProcurementItem, as: "items" }],
    });

    if (!task || task.procurement_status !== "finalized") {
      return res.status(400).json({ success: false, message: "Task must be finalized before settlement calculation" });
    }

    let calculatedTotal = 0;
    const breakdown = [];

    for (const gp of grade_pricing) {
      let item = null;
      if (gp.procurement_item_id || gp.item_id) {
        const targetId = parseInt(gp.procurement_item_id || gp.item_id);
        item = task.items.find((i) => i.item_id === targetId);
      }
      if (!item && gp.product_id) {
        item = task.items.find((i) => i.product_id === parseInt(gp.product_id));
      }
      if (!item && task.items.length === 1) {
        item = task.items[0];
      }
      if (!item) {
        return res.status(400).json({ success: false, message: `Procurement item not found for Grade ${gp.grade}` });
      }

      // Check locked grade quantity
      let splits = Array.isArray(item.grade_breakdown) ? item.grade_breakdown : [];
      if (typeof item.grade_breakdown === "string") {
        try { splits = JSON.parse(item.grade_breakdown); } catch (e) { splits = []; }
      }
      let match = splits.find((s) => String(s.grade).toUpperCase() === String(gp.grade).toUpperCase());
      if (!match && (!splits || splits.length === 0)) {
        match = { grade: gp.grade, quantity_kg: item.accepted_quantity_kg || 0 };
      }
      if (!match) {
        return res.status(400).json({ success: false, message: `Grade ${gp.grade} does not exist in locked procurement for item #${item.item_id}` });
      }

      const price = parseFloat(gp.price_per_kg ?? gp.rate_per_kg);
      if (isNaN(price) || price <= 0) {
        return res.status(400).json({ success: false, message: `Valid price_per_kg required for Grade ${gp.grade}` });
      }

      const qty = parseFloat(match.quantity_kg);
      const subtotal = parseFloat((qty * price).toFixed(2));
      calculatedTotal += subtotal;

      breakdown.push({
        procurement_item_id: item.item_id,
        product_id: item.product_id,
        grade: gp.grade,
        settled_quantity_kg: qty,
        price_per_kg: price,
        total_amount: subtotal,
      });
    }

    return res.json({
      success: true,
      data: {
        delivery_id: parseInt(delivery_id),
        calculated_total_amount: parseFloat(calculatedTotal.toFixed(2)),
        breakdown,
      },
    });
  } catch (err) {
    console.error("previewSettlementCalculation error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/**
 * POST /api/admin/settlements/:delivery_id/finalize-payment
 * Complete settlement with external bank transfer proof, create Payment Receipt, credit earnings
 */
exports.finalizePayment = async (req, res) => {
  const delivery_id = req.params.delivery_id || req.body.delivery_id;
  const { payment_method } = req.body;
  const rawPricing = req.body.grade_pricing || req.body.grade_rates;
  const transaction_id = req.body.transaction_id || req.body.transaction_reference;

  if (!payment_method || !["bank_transfer", "upi", "cash", "cheque"].includes(payment_method)) {
    return res.status(400).json({ success: false, message: "Valid payment_method is required (bank_transfer, upi, cash, cheque)" });
  }

  const cleanTxnId = (transaction_id || "").trim();
  if (!cleanTxnId) {
    return res.status(400).json({ success: false, message: "transaction_id is required" });
  }

  // Parse grade_pricing
  let parsedGradePricing = [];
  try {
    parsedGradePricing = typeof rawPricing === "string" ? JSON.parse(rawPricing) : rawPricing;
    if (!Array.isArray(parsedGradePricing) || parsedGradePricing.length === 0) {
      throw new Error("Empty grade_pricing array");
    }
  } catch (e) {
    return res.status(400).json({ success: false, message: "Valid grade_pricing array is required" });
  }

  const t = await db.sequelize.transaction();
  try {
    const task = await db.PickupDelivery.findByPk(delivery_id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
      include: [
        { model: db.Farmer, as: "farmer" },
        { model: db.ProcurementItem, as: "items", include: [{ model: db.Product, as: "product" }] },
      ],
    });

    if (!task) {
      await t.rollback();
      return res.status(404).json({ success: false, message: "Procurement task not found" });
    }

    if (!task.is_procurement_locked || task.procurement_status !== "finalized") {
      await t.rollback();
      return res.status(400).json({ success: false, message: "Procurement must be finalized and locked before settlement" });
    }

    // ── Idempotent Recovery Safeguard ──
    if (task.is_payment_locked && (task.payment_status === "fully_paid" || task.payment_status === "paid")) {
      // If same transaction ID is submitted again after external transfer, handle as recovery
      if (task.transaction_id === cleanTxnId) {
        await t.commit();
        return res.status(200).json({
          success: true,
          message: "Settlement already finalized and locked for this transaction",
          data: {
            delivery_id: task.delivery_id,
            payment_status: "paid",
            total_payable_amount: task.total_payable_amount,
            transaction_id: task.transaction_id,
            payment_receipt_url: `/api/secure-documents/payment-receipt/${task.delivery_id}`,
          },
        });
      }

      await t.rollback();
      return res.status(409).json({ success: false, message: "Settlement is already finalized and permanently locked" });
    }

    // Must have a proof screenshot
    if (!req.file && !task.transaction_proof_filename) {
      await t.rollback();
      return res.status(400).json({ success: false, message: "Transaction proof screenshot is required" });
    }

    const proofFilename = req.file ? req.file.filename : task.transaction_proof_filename;
    const proofFullPath = getTransactionProofPath(proofFilename);

    // ── Calculate and Build Settlement Items ──
    let totalPayable = 0;
    const settlementRecords = [];

    for (const gp of parsedGradePricing) {
      let item = null;
      if (gp.procurement_item_id || gp.item_id) {
        const targetId = parseInt(gp.procurement_item_id || gp.item_id);
        item = task.items.find((i) => i.item_id === targetId);
      }
      if (!item && gp.product_id) {
        item = task.items.find((i) => i.product_id === parseInt(gp.product_id));
      }
      if (!item && task.items.length === 1) {
        item = task.items[0];
      }
      if (!item) {
        await t.rollback();
        return res.status(400).json({ success: false, message: `Procurement item not found for Grade ${gp.grade}` });
      }

      let splits = Array.isArray(item.grade_breakdown) ? item.grade_breakdown : [];
      if (typeof item.grade_breakdown === "string") {
        try { splits = JSON.parse(item.grade_breakdown); } catch (e) { splits = []; }
      }
      let match = splits.find((s) => String(s.grade).toUpperCase() === String(gp.grade).toUpperCase());
      if (!match && (!splits || splits.length === 0)) {
        match = { grade: gp.grade, quantity_kg: item.accepted_quantity_kg || 0 };
      }
      if (!match) {
        await t.rollback();
        return res.status(400).json({ success: false, message: `Grade ${gp.grade} does not exist in locked procurement for item #${item.item_id}` });
      }

      const rate = parseFloat(gp.price_per_kg ?? gp.rate_per_kg);
      if (isNaN(rate) || rate <= 0) {
        await t.rollback();
        return res.status(400).json({ success: false, message: `Invalid rate for Grade ${gp.grade}` });
      }

      const qty = parseFloat(match.quantity_kg);
      const amount = parseFloat((qty * rate).toFixed(2));
      totalPayable += amount;

      settlementRecords.push({
        delivery_id: task.delivery_id,
        procurement_item_id: item.item_id,
        product_id: item.product_id,
        grade: gp.grade,
        settled_quantity_kg: qty,
        price_per_kg: rate,
        total_amount: amount,
      });
    }

    totalPayable = parseFloat(totalPayable.toFixed(2));

    // Delete existing settlement_items if retrying before lock
    await db.SettlementItem.destroy({ where: { delivery_id: task.delivery_id }, transaction: t });
    const createdSettlements = await db.SettlementItem.bulkCreate(settlementRecords, { transaction: t });

    // Include product details for receipt generation
    const settlementsWithProducts = await db.SettlementItem.findAll({
      where: { delivery_id: task.delivery_id },
      include: [{ model: db.Product, as: "product" }],
      transaction: t,
    });

    // ── Generate Payment Receipt PDF into private storage ──
    const now = new Date();
    const receiptFilename = `PAY_${task.delivery_number}.pdf`;
    const receiptFullPath = getPaymentReceiptPath(receiptFilename);

    task.payment_status = "paid";
    task.payment_method = payment_method;
    task.transaction_id = cleanTxnId;
    task.payment_finalized_at = now;

    await generatePaymentReceiptPDF(task, settlementsWithProducts, proofFullPath, receiptFullPath);

    // ── Upsert FarmerEarning with unique constraint guarantee ──
    const existingEarning = await db.FarmerEarning.findOne({
      where: { pickup_delivery_id: task.delivery_id },
      transaction: t,
    });

    if (existingEarning) {
      await existingEarning.update({
        quantity_supplied_kg: task.items.reduce((sum, it) => sum + parseFloat(it.accepted_quantity_kg || 0), 0),
        price_per_kg: parseFloat((totalPayable / Math.max(1, task.items.reduce((sum, it) => sum + parseFloat(it.accepted_quantity_kg || 0), 0))).toFixed(2)),
        total_amount: totalPayable,
        net_amount: totalPayable,
        payment_status: "paid",
        payment_date: now,
        payment_method,
        transaction_id: cleanTxnId,
        transaction_reference: cleanTxnId,
        remarks: `Fully settled procurement #${task.delivery_number} (Ref: ${cleanTxnId})`,
      }, { transaction: t });
    } else {
      await db.FarmerEarning.create({
        farmer_id: task.farmer_id,
        crop_id: task.crop_id || null,
        pickup_delivery_id: task.delivery_id,
        quantity_supplied_kg: task.items.reduce((sum, it) => sum + parseFloat(it.accepted_quantity_kg || 0), 0),
        price_per_kg: parseFloat((totalPayable / Math.max(1, task.items.reduce((sum, it) => sum + parseFloat(it.accepted_quantity_kg || 0), 0))).toFixed(2)),
        total_amount: totalPayable,
        net_amount: totalPayable,
        payment_status: "paid",
        payment_date: now,
        payment_method,
        transaction_id: cleanTxnId,
        transaction_reference: cleanTxnId,
        remarks: `Fully settled procurement #${task.delivery_number} (Ref: ${cleanTxnId})`,
      }, { transaction: t });

      // Increment Farmer.total_earnings ONLY once upon new paid earning
      await db.Farmer.increment(
        { total_earnings: totalPayable },
        { where: { farmer_id: task.farmer_id }, transaction: t }
      );
    }

    // ── Lock Payment State Permanently ──
    await task.update({
      payment_status: "paid",
      total_payable_amount: totalPayable,
      payment_method,
      transaction_id: cleanTxnId,
      transaction_proof_filename: proofFilename,
      is_payment_locked: true,
      payment_finalized_at: now,
      payment_finalized_by: req.user.user_id,
      payment_receipt_filename: receiptFilename,
    }, { transaction: t });

    await t.commit();

    // ── Notify Farmer Asynchronously ──
    (async () => {
      try {
        if (task.farmer && task.farmer.user_id) {
          await sendNotification({
            userId: task.farmer.user_id,
            type: "order",
            title: "💰 Payment Settled & Receipt Issued",
            message: `Your procurement #${task.delivery_number} has been settled. Amount of ₹${totalPayable.toLocaleString("en-IN")} credited.`,
            referenceType: "payment",
            referenceId: task.delivery_id,
            priority: "high",
            fcmData: {
              screen: "order_detail",
              delivery_id: String(task.delivery_id),
            },
          });
        }
      } catch (notifErr) {
        console.error("🔔 Notification dispatch error:", notifErr);
      }
    })();

    return res.status(200).json({
      success: true,
      message: "Payment finalized successfully. Receipt generated and payment locked.",
      data: {
        delivery_id: task.delivery_id,
        payment_status: "paid",
        total_payable_amount: totalPayable,
        transaction_id: cleanTxnId,
        is_payment_locked: true,
        payment_receipt_url: `/api/secure-documents/payment-receipt/${task.delivery_id}`,
        transaction_proof_url: `/api/secure-documents/transaction-proof/${task.delivery_id}`,
      },
    });
  } catch (error) {
    await t.rollback();
    console.error("finalizePayment error:", error);
    return res.status(500).json({ success: false, message: error.message || "Internal server error" });
  }
};

/**
 * POST /api/admin/settlements/:delivery_id/regenerate-receipt
 * Recovery endpoint to rebuild missing PDF without touching financial totals
 */
exports.regeneratePaymentReceipt = async (req, res) => {
  try {
    const { delivery_id } = req.params;
    const task = await db.PickupDelivery.findByPk(delivery_id, {
      include: [
        { model: db.Farmer, as: "farmer" },
        {
          model: db.SettlementItem,
          as: "settlement_items",
          include: [{ model: db.Product, as: "product" }],
        },
      ],
    });

    if (!task || !task.is_payment_locked) {
      return res.status(400).json({ success: false, message: "Task must be in locked payment state to regenerate receipt" });
    }

    const receiptFilename = task.payment_receipt_filename || `PAY_${task.delivery_number}.pdf`;
    const receiptFullPath = getPaymentReceiptPath(receiptFilename);
    const proofFullPath = task.transaction_proof_filename
      ? getTransactionProofPath(task.transaction_proof_filename)
      : null;

    await generatePaymentReceiptPDF(task, task.settlement_items, proofFullPath, receiptFullPath);

    if (!task.payment_receipt_filename) {
      await task.update({ payment_receipt_filename: receiptFilename });
    }

    return res.json({
      success: true,
      message: "Payment receipt regenerated successfully",
      data: { payment_receipt_url: `/api/secure-documents/payment-receipt/${task.delivery_id}` },
    });
  } catch (err) {
    console.error("regeneratePaymentReceipt error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
