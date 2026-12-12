const User = require('../models/User');

exports.getSettings = async (req, res) => {
  res.status(200).json({
    success: true,
    settings: {
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      organization: req.user.organization,
      notificationPreferences: req.user.notificationPreferences,
      detectionThresholds: req.user.detectionThresholds,
    },
  });
};

exports.updateProfileAndPreferences = async (req, res, next) => {
  try {
    const { name, organization, notificationPreferences, detectionThresholds } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (name) user.name = name;
    if (organization !== undefined) user.organization = organization;
    if (notificationPreferences) {
      user.notificationPreferences = {
        ...user.notificationPreferences.toObject(),
        ...notificationPreferences,
      };
    }
    if (detectionThresholds) {
      user.detectionThresholds = {
        ...user.detectionThresholds.toObject(),
        ...detectionThresholds,
      };
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      settings: {
        name: user.name,
        email: user.email,
        role: user.role,
        organization: user.organization,
        notificationPreferences: user.notificationPreferences,
        detectionThresholds: user.detectionThresholds,
      },
    });
  } catch (error) {
    return next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
};
