const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');

/**
 * Allows either an authorized IoT network sensor (via x-sensor-api-key header)
 * OR an authenticated dashboard user (via Bearer JWT) to submit telemetry events.
 * Marks req.authContext = 'sensor' or 'user' so the controller enforces sourceMode rules.
 */
const authenticateTelemetryOrUser = async (req, res, next) => {
  const sensorKey = req.headers['x-sensor-api-key'];
  if (sensorKey) {
    if (sensorKey !== env.sensorApiKey) {
      return res.status(401).json({
        success: false,
        message: 'Invalid sensor API key.',
      });
    }
    req.authContext = 'sensor';
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Provide either a Bearer token or an authorized x-sensor-api-key header.',
    });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }
    req.user = user;
    req.authContext = 'user';
    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
};

module.exports = { authenticateTelemetryOrUser };
