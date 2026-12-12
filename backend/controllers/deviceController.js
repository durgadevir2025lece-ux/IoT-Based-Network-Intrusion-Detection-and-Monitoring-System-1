const Device = require('../models/Device');
const Alert = require('../models/Alert');
const { getIO } = require('../socket/socketHandler');

exports.getDevices = async (req, res, next) => {
  try {
    const { status, deviceType, search } = req.query;
    const filter = {};

    if (status && status !== 'all') filter.status = status;
    if (deviceType && deviceType !== 'all') filter.deviceType = deviceType;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { ipAddress: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
      ];
    }

    const devices = await Device.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: devices.length,
      devices,
    });
  } catch (error) {
    return next(error);
  }
};

exports.getDeviceById = async (req, res, next) => {
  try {
    const device = await Device.findById(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, message: 'IoT device not found.' });
    }
    const recentAlerts = await Alert.find({ device: device._id }).sort({ createdAt: -1 }).limit(10);
    return res.status(200).json({ success: true, device, recentAlerts });
  } catch (error) {
    return next(error);
  }
};

exports.createDevice = async (req, res, next) => {
  try {
    const device = await Device.create({
      ...req.body,
      createdBy: req.user._id,
      lastSeen: new Date(),
    });

    const io = getIO();
    if (io) {
      io.emit('device:created', device);
      io.emit('dashboard:refresh', { timestamp: new Date().toISOString() });
    }

    return res.status(201).json({
      success: true,
      message: 'IoT device added successfully.',
      device,
    });
  } catch (error) {
    return next(error);
  }
};

exports.updateDevice = async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'ipAddress',
      'macAddress',
      'deviceType',
      'location',
      'firmwareVersion',
      'status',
      'riskScore',
      'bandwidthLimitMbps',
      'notes',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }
    updates.lastSeen = new Date();

    const device = await Device.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!device) {
      return res.status(404).json({ success: false, message: 'IoT device not found.' });
    }

    const io = getIO();
    if (io) {
      io.emit('device:updated', device);
      io.emit('dashboard:refresh', { timestamp: new Date().toISOString() });
    }

    return res.status(200).json({
      success: true,
      message: 'IoT device updated successfully.',
      device,
    });
  } catch (error) {
    return next(error);
  }
};

exports.deleteDevice = async (req, res, next) => {
  try {
    const device = await Device.findByIdAndDelete(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, message: 'IoT device not found.' });
    }

    const io = getIO();
    if (io) {
      io.emit('device:deleted', { id: device._id });
      io.emit('dashboard:refresh', { timestamp: new Date().toISOString() });
    }

    return res.status(200).json({
      success: true,
      message: 'IoT device removed successfully.',
      id: device._id,
    });
  } catch (error) {
    return next(error);
  }
};
