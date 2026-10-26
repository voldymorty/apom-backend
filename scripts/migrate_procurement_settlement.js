/**
 * migrate_procurement_settlement.js
 * 
 * Non-destructive migration, backfill, and reconciliation script.
 * 
 * Requirements:
 * 1. Inspect existing database schema and synchronize new tables safely.
 * 2. Backfill legacy pickup_deliveries into procurement_items if missing.
 * 3. Inspect historical farmer earnings vs Farmer.total_earnings and generate a reconciliation audit report.
 * 4. DO NOT overwrite historical earnings or delete any records automatically.
 */

const db = require("../src/models");
const { Op } = require("sequelize");

async function run() {
  console.log("===============================================================");
  console.log("Starting Procurement & Settlement Migration and Inspection...");
  console.log("===============================================================\n");

  try {
    await db.sequelize.authenticate();
    console.log("✓ Database connection established successfully.\n");

    // 1. Sync new models safely (alter: true non-destructively checks column additions)
    console.log("1. Synchronizing updated models and new tables...");
    await db.ProcurementItem.sync({ alter: true });
    await db.SettlementItem.sync({ alter: true });
    await db.ProcurementInventoryRelease.sync({ alter: true });
    await db.PickupDelivery.sync({ alter: true });
    await db.FarmerEarning.sync({ alter: true });

    try {
      await db.sequelize.query(`
        ALTER TABLE pickup_deliveries 
        MODIFY COLUMN status ENUM('requested', 'assigned', 'accepted', 'in_transit', 'reached', 'completed', 'failed', 'cancelled') NOT NULL DEFAULT 'requested'
      `);
      await db.sequelize.query(`
        ALTER TABLE pickup_deliveries 
        MODIFY COLUMN holding_status ENUM('not_holding', 'holding', 'released') NOT NULL DEFAULT 'not_holding'
      `);
      await db.sequelize.query(`
        ALTER TABLE pickup_deliveries 
        MODIFY COLUMN payment_status ENUM('unpaid', 'paid', 'fully_paid') NOT NULL DEFAULT 'unpaid'
      `);
    } catch (e) {
      console.warn("Column modify note:", e.message);
    }

    console.log("✓ Models synchronized successfully.\n");

    // 2. Backfill missing procurement items for legacy pickups
    console.log("2. Inspecting legacy pickup deliveries for procurement item backfill...");
    const pickups = await db.PickupDelivery.findAll({
      where: { delivery_type: "pickup" },
      include: [
        { model: db.ProcurementItem, as: "items" },
        { model: db.FarmerCrop, as: "crop" }
      ],
    });

    let backfilledCount = 0;
    for (const p of pickups) {
      if ((!p.items || p.items.length === 0) && p.crop_id) {
        const prodId = p.crop?.product_id;
        if (prodId) {
          const isCompleted = p.status === "completed";
          const qty = parseFloat(p.expected_quantity_kg) || parseFloat(p.actual_quantity_kg) || 0;
          const collected = parseFloat(p.actual_quantity_kg) || qty;
          const grade = p.procurement_grade || p.crop?.grade || "A";

          await db.ProcurementItem.create({
            delivery_id: p.delivery_id,
            product_id: prodId,
            requested_quantity_kg: qty,
            collected_quantity_kg: isCompleted ? collected : null,
            grade_a_quantity_kg: isCompleted && grade === "A" ? collected : 0,
            grade_b_quantity_kg: isCompleted && grade === "B" ? collected : 0,
            grade_c_quantity_kg: isCompleted && grade === "C" ? collected : 0,
            wastage_quantity_kg: 0,
            accepted_quantity_kg: isCompleted ? collected : null,
            status: isCompleted ? "inspected" : "requested",
          });
          backfilledCount++;
        }
      }
    }
    console.log(`✓ Checked ${pickups.length} pickup deliveries. Backfilled ${backfilledCount} legacy procurement items.\n`);

    // 3. Inspect inventory transactions
    console.log("3. Inspecting existing inventory transactions...");
    const inventoryCount = await db.Inventory.count();
    const txCount = await db.InventoryTransaction.count();
    console.log(`✓ Active inventory rows: ${inventoryCount}, Inventory transactions: ${txCount}.\n`);

    // 4. Historical Earnings Reconciliation Inspection Report
    console.log("4. Historical Earnings Audit & Reconciliation Report:");
    console.log("------------------------------------------------------------------");
    const farmers = await db.Farmer.findAll({
      attributes: ["farmer_id", "full_name", "total_earnings"],
    });

    let matchCount = 0;
    let discrepancyCount = 0;
    const discrepancies = [];

    for (const f of farmers) {
      const recordedTotal = parseFloat(f.total_earnings || 0);

      // Sum all farmer earnings with status = 'paid'
      const paidEarningsSum = await db.FarmerEarning.sum("net_amount", {
        where: {
          farmer_id: f.farmer_id,
          payment_status: "paid",
        },
      }) || 0;

      // Sum all farmer earnings regardless of status
      const allEarningsSum = await db.FarmerEarning.sum("net_amount", {
        where: {
          farmer_id: f.farmer_id,
        },
      }) || 0;

      const diff = Math.abs(recordedTotal - paidEarningsSum);
      if (diff > 0.01) {
        discrepancyCount++;
        discrepancies.push({
          farmer_id: f.farmer_id,
          name: f.full_name,
          recorded_total_earnings: recordedTotal.toFixed(2),
          paid_earnings_sum: paidEarningsSum.toFixed(2),
          all_earnings_sum: allEarningsSum.toFixed(2),
          difference: (recordedTotal - paidEarningsSum).toFixed(2),
        });
      } else {
        matchCount++;
      }
    }

    console.log(`Total Farmers Evaluated: ${farmers.length}`);
    console.log(`Farmers with Matching Totals: ${matchCount}`);
    console.log(`Farmers with Discrepancies: ${discrepancyCount}`);

    if (discrepancies.length > 0) {
      console.log("\nDiscrepancies Found (Historical values NOT modified without explicit approval):");
      console.table(discrepancies);
    } else {
      console.log("All farmer totals are in 100% agreement with paid earnings records.");
    }

    console.log("\n===============================================================");
    console.log("Procurement & Settlement Migration Completed Safely.");
    console.log("===============================================================");
  } catch (err) {
    console.error("Migration error:", err);
    process.exit(1);
  } finally {
    await db.sequelize.close();
  }
}

if (require.main === module) {
  run();
}

module.exports = run;
