const fs = require("fs");
const path = require("path");
const {
  generateProcurementReceiptPDF,
  generatePaymentReceiptPDF,
} = require("./src/utils/pdfGenerator");

const outputDir = path.join(__dirname, "test_output");
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Find a sample image for proof
const sampleProofCandidates = [
  path.join(__dirname, "src/uploads/6563694723/profile/1781242765063_profile_photo.jpg"),
  path.join(__dirname, "src/uploads/6884268899/profile/1781246824572_profile_photo.jpg"),
];
let sampleProofImage = null;
for (const p of sampleProofCandidates) {
  if (fs.existsSync(p)) {
    sampleProofImage = p;
    break;
  }
}

async function runTests() {
  console.log("=== STARTING PDF GENERATION TESTS ===");

  // ── TEST 1: Single Page Procurement Receipt ──
  console.log("\n[Test 1] Generating Single Page Procurement Receipt...");
  const taskProcurementSingle = {
    delivery_number: "DEL-2026-001",
    procurement_finalized_at: new Date("2026-06-16T10:30:00Z"),
    holding_status: "holding",
    farmer: {
      full_name: "Amit Agarwal",
      user: { mobile_number: "9999999999" },
    },
    pickup_address: "Babuganj, Hasanganj, Lucknow, UTTARPRADESH, 226007",
    procurement_remarks: "All mangoes inspected at hub. Sorted for Grade A and B export packaging.",
  };

  const itemsProcurementSingle = [
    {
      product_id: 1,
      product: { product_name: "Fresh Premium Mangoes (Alphonso)" },
      requested_quantity_kg: 1500,
      collected_quantity_kg: 1500,
      wastage_quantity_kg: 75,
      accepted_quantity_kg: 1425,
      grade_breakdown: JSON.stringify([
        { grade: "A", quantity_kg: 1000 },
        { grade: "B", quantity_kg: 425 },
      ]),
    },
    {
      product_id: 2,
      product: { product_name: "Organic Tender Coconuts" },
      requested_quantity_kg: 500,
      collected_quantity_kg: 500,
      wastage_quantity_kg: 20,
      accepted_quantity_kg: 480,
      grade_breakdown: [
        { grade: "A", quantity_kg: 480 },
      ],
    },
  ];

  const proc1Path = path.join(outputDir, "test_procurement_single.pdf");
  await generateProcurementReceiptPDF(taskProcurementSingle, itemsProcurementSingle, proc1Path);
  console.log("✓ Generated:", proc1Path, `(${fs.statSync(proc1Path).size} bytes)`);

  // ── TEST 2: Multi-Page Procurement Receipt ──
  console.log("\n[Test 2] Generating Multi-Page Procurement Receipt (10 items)...");
  const itemsProcurementMulti = [];
  for (let i = 1; i <= 10; i++) {
    itemsProcurementMulti.push({
      product_id: i,
      product: { product_name: `Agricultural Harvest Item #${i} - Regional Variety Special Grade` },
      requested_quantity_kg: 200 * i,
      collected_quantity_kg: 195 * i,
      wastage_quantity_kg: 10 * i,
      accepted_quantity_kg: 185 * i,
      grade_breakdown: [
        { grade: "A", quantity_kg: 120 * i },
        { grade: "B", quantity_kg: 65 * i },
      ],
    });
  }

  const proc2Path = path.join(outputDir, "test_procurement_multi.pdf");
  await generateProcurementReceiptPDF(
    {
      ...taskProcurementSingle,
      delivery_number: "DEL-2026-MULTI",
      procurement_remarks: "Multi-lot procurement containing 10 diversified agricultural commodities. Verified across digital weighbridges with moisture analysis.",
    },
    itemsProcurementMulti,
    proc2Path
  );
  console.log("✓ Generated:", proc2Path, `(${fs.statSync(proc2Path).size} bytes)`);

  // ── TEST 3: Payment Receipt With Proof Image ──
  console.log("\n[Test 3] Generating Payment Receipt with Proof Image...");
  const taskPaymentSingle = {
    delivery_number: "DEL-2026-001",
    payment_finalized_at: new Date("2026-06-16T14:45:00Z"),
    payment_status: "paid",
    payment_method: "bank_transfer",
    transaction_id: "TXN90284710492",
    farmer: {
      full_name: "Amit Agarwal",
      user: { mobile_number: "9999999999" },
    },
    pickup_address: "Babuganj, Hasanganj, Lucknow, UTTARPRADESH, 226007",
    wastage_quantity_kg: 75,
  };

  const settlementItems = [
    {
      product_id: 1,
      product: { product_name: "Fresh Premium Mangoes" },
      grade: "A",
      settled_quantity_kg: 1425,
      price_per_kg: 95.0,
      total_amount: 135375.0,
    },
  ];

  const pay1Path = path.join(outputDir, "test_payment_with_proof.pdf");
  await generatePaymentReceiptPDF(taskPaymentSingle, settlementItems, sampleProofImage, pay1Path);
  console.log("✓ Generated:", pay1Path, `(${fs.statSync(pay1Path).size} bytes)`);

  // ── TEST 4: Payment Receipt Without Proof Image (Fallback electronic badge) ──
  console.log("\n[Test 4] Generating Payment Receipt without Proof Image (fallback)...");
  const pay2Path = path.join(outputDir, "test_payment_no_proof_fallback.pdf");
  await generatePaymentReceiptPDF(
    {
      ...taskPaymentSingle,
      delivery_number: "DEL-2026-002",
      payment_method: "upi",
      transaction_id: "UPI-APOM-9988221100",
    },
    settlementItems,
    null,
    pay2Path
  );
  console.log("✓ Generated:", pay2Path, `(${fs.statSync(pay2Path).size} bytes)`);

  // ── TEST 5: Payment Receipt Multi-Page ──
  console.log("\n[Test 5] Generating Multi-Page Payment Receipt (8 settlement items)...");
  const multiSettlements = [];
  const grades = ["A", "B", "A", "C", "A", "B", "A", "B"];
  const products = [
    "Fresh Premium Mangoes (Alphonso)",
    "Fresh Premium Mangoes (Banganapalli)",
    "Organic Tender Coconuts",
    "Sweet Robusta Bananas",
    "Crisp Farm Carrots (Ooty)",
    "Red Vine Tomatoes",
    "Green Bell Peppers",
    "Fresh Ginger Roots",
  ];

  for (let i = 0; i < products.length; i++) {
    const qty = 250 + i * 50;
    const rate = 45 + i * 15;
    multiSettlements.push({
      product_id: i + 1,
      product: { product_name: products[i] },
      grade: grades[i],
      settled_quantity_kg: qty,
      price_per_kg: rate,
      total_amount: qty * rate,
    });
  }

  const pay3Path = path.join(outputDir, "test_payment_multi.pdf");
  await generatePaymentReceiptPDF(
    {
      ...taskPaymentSingle,
      delivery_number: "DEL-2026-PAYMULTI",
      wastage_quantity_kg: 180,
    },
    multiSettlements,
    sampleProofImage,
    pay3Path
  );
  console.log("✓ Generated:", pay3Path, `(${fs.statSync(pay3Path).size} bytes)`);

  // ── TEST 6: Edge Case (Missing optional fields / fallback values) ──
  console.log("\n[Test 6] Generating Receipt with minimal / missing data...");
  const edgeTask = {
    delivery_number: "DEL-MINIMAL",
    // farmer is null/undefined
    pickup_contact_name: "Walk-in Supplier",
    pickup_contact_number: "9876543210",
    // pickup_address is undefined
  };
  const edgeItems = [
    {
      product_id: 99,
      // product name missing
      requested_quantity_kg: "100.5",
      collected_quantity_kg: "100.5",
      wastage_quantity_kg: "0",
      accepted_quantity_kg: "100.5",
      grade_breakdown: null,
    },
  ];

  const edgeProcPath = path.join(outputDir, "test_procurement_minimal.pdf");
  await generateProcurementReceiptPDF(edgeTask, edgeItems, edgeProcPath);
  console.log("✓ Generated minimal procurement:", edgeProcPath);

  console.log("\n=== ALL PDF GENERATION TESTS PASSED ===");
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
