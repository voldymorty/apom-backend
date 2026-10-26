const router = require("express").Router();
const ctrl = require("../../controllers/admin/SettlementController");
const { verifyAdminToken } = require("../../middleware/adminAuth");
const { uploadTransactionProof } = require("../../utils/uploadConfig");

router.use(verifyAdminToken);

router.get("/", ctrl.listSettlements);
router.get("/:delivery_id", ctrl.getSettlementById);
router.post("/:delivery_id/preview", ctrl.previewSettlementCalculation);
router.post("/:delivery_id/finalize-payment", uploadTransactionProof, ctrl.finalizePayment);
router.post("/:delivery_id/finalize", uploadTransactionProof, ctrl.finalizePayment);
router.post("/finalize", uploadTransactionProof, ctrl.finalizePayment);
router.post("/:delivery_id/regenerate-receipt", ctrl.regeneratePaymentReceipt);

module.exports = router;
