const router = require("express").Router();
const ctrl = require("../../controllers/admin/ProductHoldingController");
const { verifyAdminToken } = require("../../middleware/adminAuth");

router.use(verifyAdminToken);

router.get("/", ctrl.listProductHolding);
router.post("/:delivery_id/release-inventory", ctrl.releaseInventory);
router.post("/:delivery_id/release", ctrl.releaseInventory);
router.post("/release", ctrl.releaseInventory);

module.exports = router;