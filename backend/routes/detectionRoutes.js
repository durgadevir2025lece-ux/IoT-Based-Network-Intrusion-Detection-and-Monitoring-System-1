const express = require('express');
const { body } = require('express-validator');
const detectionController = require('../controllers/detectionController');
const { protect } = require('../middleware/authMiddleware');
const { authenticateTelemetryOrUser } = require('../middleware/sensorAuthMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/logs', protect, detectionController.getDetectionLogs);
router.post('/reset', protect, detectionController.resetDetectionState);

router.post(
  '/analyze',
  authenticateTelemetryOrUser,
  [
    body('sourceIp').trim().notEmpty().withMessage('sourceIp is required'),
    validateRequest,
  ],
  detectionController.analyzeTelemetry
);

router.post('/simulate', protect, detectionController.simulateAttack);

module.exports = router;
