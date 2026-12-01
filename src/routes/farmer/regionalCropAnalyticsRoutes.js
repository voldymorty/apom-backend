const router = require('express').Router();
const controller = require('../../controllers/farmer/regionalCropAnalyticsController');
const { authenticate, authorizeRoles } = require('../../middleware/auth');

router.get('/', authenticate, authorizeRoles('farmer'), controller.getRegionalCropAnalytics);
module.exports = router;
