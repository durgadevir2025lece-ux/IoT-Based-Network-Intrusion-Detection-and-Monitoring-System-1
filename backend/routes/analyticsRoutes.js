const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/dashboard', analyticsController.getDashboard);
router.get('/', analyticsController.getAnalytics);
router.get('/report', analyticsController.exportReportData);

module.exports = router;
