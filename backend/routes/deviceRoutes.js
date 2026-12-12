const express = require('express');
const { body } = require('express-validator');
const deviceController = require('../controllers/deviceController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', deviceController.getDevices);
router.get('/:id', deviceController.getDeviceById);

router.post(
  '/',
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Device name is required'),
    body('ipAddress').trim().notEmpty().withMessage('Device IP address is required'),
    body('deviceType').trim().notEmpty().withMessage('Device type is required'),
    validateRequest,
  ],
  deviceController.createDevice
);

router.put('/:id', deviceController.updateDevice);
router.delete('/:id', deviceController.deleteDevice);

module.exports = router;
