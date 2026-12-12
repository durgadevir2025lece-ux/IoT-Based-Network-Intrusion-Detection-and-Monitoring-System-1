const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization: user.organization,
    notificationPreferences: user.notificationPreferences,
    detectionThresholds: user.detectionThresholds,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, organization, role } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const allowedRole = ['analyst', 'viewer'].includes(role) ? role : 'analyst';
    const user = await User.create({
      name,
      email,
      password,
      organization: organization || 'NetGuard Security Operations',
      role: allowedRole,
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

exports.getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

exports.logout = async (req, res) => {
  // JWT is stateless; client clears token on logout while server logs confirmation.
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};
