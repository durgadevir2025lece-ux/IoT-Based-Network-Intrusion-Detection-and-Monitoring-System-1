const express = require('express');
const { body } = require('express-validator');
const trafficController = require('../controllers/trafficController');
const { protect } = require('../middleware/authMiddleware');
const { authenticateTelemetryOrUser } = require('../middleware/sensorAuthMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', protect, trafficController.getTraffic);
router.get('/stats', protect, trafficController.getTrafficStats);

router.post(
  '/ingest',
  authenticateTelemetryOrUser,
  [
    body('sourceIp').trim().notEmpty().withMessage('sourceIp is required'),
    body('incomingBytes').isNumeric().withMessage('incomingBytes must be a number'),
    body('outgoingBytes').isNumeric().withMessage('outgoingBytes must be a number'),
    body('packetsCount').isNumeric().withMessage('packetsCount must be a number'),
    body('packetsPerSecond').isNumeric().withMessage('packetsPerSecond must be a number'),
    body('bandwidthMbps').isNumeric().withMessage('bandwidthMbps must be a number'),
    validateRequest,
  ],
  trafficController.ingestTraffic
);

module.exports = router;
