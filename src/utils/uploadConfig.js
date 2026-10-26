const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { PROOFS_DIR } = require("./secureStorage");

const proofStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(PROOFS_DIR)) {
      fs.mkdirSync(PROOFS_DIR, { recursive: true });
    }
    cb(null, PROOFS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    cb(null, `proof_${uniqueSuffix}${ext}`);
  },
});

const proofFilter = (req, file, cb) => {
  const allowedMimes = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
  if (allowedMimes.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only PNG, JPG, and WebP images are allowed."), false);
  }
};

const proofUpload = multer({
  storage: proofStorage,
  fileFilter: proofFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

const uploadTransactionProofFields = proofUpload.fields([
  { name: "transaction_proof", maxCount: 1 },
  { name: "proof_file", maxCount: 1 },
]);

const uploadTransactionProof = (req, res, next) => {
  uploadTransactionProofFields(req, res, (err) => {
    if (err) return next(err);
    if (req.files) {
      req.file = req.files["transaction_proof"]?.[0] || req.files["proof_file"]?.[0];
    }
    next();
  });
};

module.exports = {
  uploadTransactionProof,
};
