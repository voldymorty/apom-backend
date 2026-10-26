const fs = require("fs");
const path = require("path");

const PRIVATE_STORAGE_ROOT = path.join(__dirname, "../../storage/private");
const PROCUREMENT_RECEIPTS_DIR = path.join(PRIVATE_STORAGE_ROOT, "receipts/procurement");
const PAYMENT_RECEIPTS_DIR = path.join(PRIVATE_STORAGE_ROOT, "receipts/payment");
const PROOFS_DIR = path.join(PRIVATE_STORAGE_ROOT, "proofs");

// Ensure all private storage directories exist
[
  PRIVATE_STORAGE_ROOT,
  path.join(PRIVATE_STORAGE_ROOT, "receipts"),
  PROCUREMENT_RECEIPTS_DIR,
  PAYMENT_RECEIPTS_DIR,
  PROOFS_DIR,
].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

module.exports = {
  PRIVATE_STORAGE_ROOT,
  PROCUREMENT_RECEIPTS_DIR,
  PAYMENT_RECEIPTS_DIR,
  PROOFS_DIR,

  getProcurementReceiptPath: (filename) => path.join(PROCUREMENT_RECEIPTS_DIR, filename),
  getPaymentReceiptPath: (filename) => path.join(PAYMENT_RECEIPTS_DIR, filename),
  getTransactionProofPath: (filename) => path.join(PROOFS_DIR, filename),
};
