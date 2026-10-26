const fs = require("fs");
const path = require("path");
const db = require("../../models");
const {
  getProcurementReceiptPath,
  getPaymentReceiptPath,
  getTransactionProofPath,
} = require("../../utils/secureStorage");

/**
 * Common ownership authorization checker:
 * - Admin can view any document
 * - Delivery personnel can view documents for their assigned tasks
 * - Farmer can ONLY view documents belonging to their own farmer profile
 */
async function authorizeTaskAccess(req, delivery_id) {
  const task = await db.PickupDelivery.findByPk(delivery_id, {
    include: [{ model: db.Farmer, as: "farmer" }],
  });

  if (!task) return { error: 404, message: "Procurement task not found" };

  const userRole = req.user.role;
  const userId = req.user.user_id;

  if (userRole === "admin") {
    return { task };
  }

  if (userRole === "farmer" && task.farmer && task.farmer.user_id === userId) {
    return { task };
  }

  if (userRole === "delivery" && task.delivery_person_id) {
    const dp = await db.DeliveryPersonnel.findOne({ where: { user_id: userId } });
    if (dp && dp.delivery_person_id === task.delivery_person_id) {
      return { task };
    }
  }

  return { error: 403, message: "Access denied: You do not have permission to view this document" };
}

exports.streamProcurementReceipt = async (req, res) => {
  try {
    const { delivery_id } = req.params;
    const auth = await authorizeTaskAccess(req, delivery_id);
    if (auth.error) {
      return res.status(auth.error).json({ success: false, message: auth.message });
    }

    const { task } = auth;
    if (!task.procurement_receipt_filename) {
      return res.status(404).json({ success: false, message: "Procurement receipt has not yet been finalized" });
    }

    const filePath = getProcurementReceiptPath(task.procurement_receipt_filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "Receipt file not found on server storage" });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Procurement_Receipt_${task.delivery_number}.pdf"`);
    return fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error("streamProcurementReceipt error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

exports.streamPaymentReceipt = async (req, res) => {
  try {
    const { delivery_id } = req.params;
    const auth = await authorizeTaskAccess(req, delivery_id);
    if (auth.error) {
      return res.status(auth.error).json({ success: false, message: auth.message });
    }

    const { task } = auth;
    if (!task.payment_receipt_filename) {
      return res.status(404).json({ success: false, message: "Payment receipt has not yet been finalized" });
    }

    const filePath = getPaymentReceiptPath(task.payment_receipt_filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "Receipt file not found on server storage" });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Payment_Receipt_${task.delivery_number}.pdf"`);
    return fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error("streamPaymentReceipt error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

exports.streamTransactionProof = async (req, res) => {
  try {
    const { delivery_id } = req.params;
    const auth = await authorizeTaskAccess(req, delivery_id);
    if (auth.error) {
      return res.status(auth.error).json({ success: false, message: auth.message });
    }

    const { task } = auth;
    if (!task.transaction_proof_filename) {
      return res.status(404).json({ success: false, message: "Transaction proof screenshot not found" });
    }

    const filePath = getTransactionProofPath(task.transaction_proof_filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "Proof file not found on server storage" });
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
    };
    const contentType = mimeMap[ext] || "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `inline; filename="proof_${task.delivery_number}${ext}"`);
    return fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error("streamTransactionProof error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
