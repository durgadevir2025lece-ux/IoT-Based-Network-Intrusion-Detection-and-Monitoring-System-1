const express = require('express');
const { body } = require('express-validator');
const settingsController = require('../controllers/settingsController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', settingsController.getSettings);
router.put('/', settingsController.updateProfileAndPreferences);
router.put(
  '/password',
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
    validateRequest,
  ],
  settingsController.changePassword
);

module.exports = router;
