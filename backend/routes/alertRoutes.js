const express = require('express');
const alertController = require('../controllers/alertController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', alertController.getAlerts);
router.get('/:id', alertController.getAlertById);
router.patch('/:id/resolve', alertController.resolveAlert);
router.delete('/:id', alertController.deleteAlert);

module.exports = router;
