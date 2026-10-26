const router = require("express").Router();
const jwt = require("jsonwebtoken");
const ctrl = require("../controllers/common/secureDocumentController");

// Authentication middleware that accepts Bearer header OR ?token= query parameter (for direct browser PDF viewing)
const authenticateFlexible = (req, res, next) => {
  let token = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else if (req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication token required" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
};

router.use(authenticateFlexible);

router.get("/procurement-receipt/:delivery_id", ctrl.streamProcurementReceipt);
router.get("/payment-receipt/:delivery_id", ctrl.streamPaymentReceipt);
router.get("/transaction-proof/:delivery_id", ctrl.streamTransactionProof);

module.exports = router;
