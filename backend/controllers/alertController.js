const Alert = require('../models/Alert');
const Device = require('../models/Device');
const { getIO } = require('../socket/socketHandler');

exports.getAlerts = async (req, res, next) => {
  try {
    const { severity, status, attackType, sourceMode, limit = 100 } = req.query;
    const filter = {};

    if (severity && severity !== 'all') filter.severity = severity;
    if (status && status !== 'all') filter.status = status;
    if (attackType && attackType !== 'all') filter.attackType = attackType;
    if (sourceMode && sourceMode !== 'all') filter.sourceMode = sourceMode;

    const alerts = await Alert.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 100, 500))
      .populate('device', 'name ipAddress deviceType status')
      .populate('resolvedBy', 'name email');

    const summary = await Alert.aggregate([
      {
        $group: {
          _id: '$severity',
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] } },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      count: alerts.length,
      alerts,
      summary,
    });
  } catch (error) {
    return next(error);
  }
};

exports.getAlertById = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id)
      .populate('device', 'name ipAddress deviceType status location')
      .populate('resolvedBy', 'name email');

    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found.' });
    }

    return res.status(200).json({ success: true, alert });
  } catch (error) {
    return next(error);
  }
};

exports.resolveAlert = async (req, res, next) => {
  try {
    const { status = 'resolved', resolutionNotes = '' } = req.body;
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found.' });
    }

    alert.status = ['open', 'investigating', 'resolved'].includes(status) ? status : 'resolved';
    if (alert.status === 'resolved') {
      alert.resolvedBy = req.user._id;
      alert.resolvedAt = new Date();
      alert.resolutionNotes = resolutionNotes || 'Reviewed and marked resolved by analyst.';

      // Recover compromised device risk score if no other open Critical/High alerts remain
      if (alert.device) {
        const remainingSevere = await Alert.countDocuments({
          device: alert.device,
          _id: { $ne: alert._id },
          status: { $ne: 'resolved' },
          severity: { $in: ['High', 'Critical'] },
        });
        if (remainingSevere === 0) {
          const updatedDevice = await Device.findByIdAndUpdate(
            alert.device,
            { status: 'online', riskScore: 10 },
            { new: true }
          );
          const io = getIO();
          if (io && updatedDevice) io.emit('device:updated', updatedDevice);
        }
      }
    } else {
      alert.resolvedBy = null;
      alert.resolvedAt = null;
      if (resolutionNotes) alert.resolutionNotes = resolutionNotes;
    }

    await alert.save();
    await alert.populate('resolvedBy', 'name email');

    const io = getIO();
    if (io) {
      io.emit('alert:updated', alert);
      io.emit('dashboard:refresh', { timestamp: new Date().toISOString() });
    }

    return res.status(200).json({
      success: true,
      message: `Alert status updated to ${alert.status}.`,
      alert,
    });
  } catch (error) {
    return next(error);
  }
};

exports.deleteAlert = async (req, res, next) => {
  try {
    const alert = await Alert.findByIdAndDelete(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found.' });
    }

    const io = getIO();
    if (io) {
      io.emit('alert:deleted', { id: alert._id });
      io.emit('dashboard:refresh', { timestamp: new Date().toISOString() });
    }

    return res.status(200).json({
      success: true,
      message: 'Alert deleted successfully.',
      id: alert._id,
    });
  } catch (error) {
    return next(error);
  }
};
