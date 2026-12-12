const NetworkTraffic = require('../models/NetworkTraffic');
const { analyzeAndRecordEvent } = require('../services/intrusionDetectionService');
const { getIO } = require('../socket/socketHandler');

exports.getTraffic = async (req, res, next) => {
  try {
    const { limit = 50, anomalousOnly, sourceMode, protocol } = req.query;
    const filter = {};

    if (anomalousOnly === 'true') filter.isAnomalous = true;
    if (sourceMode && sourceMode !== 'all') filter.sourceMode = sourceMode;
    if (protocol && protocol !== 'all') filter.protocol = protocol.toUpperCase();

    const records = await NetworkTraffic.find(filter)
      .sort({ recordedAt: -1 })
      .limit(Math.min(Number(limit) || 50, 500));

    return res.status(200).json({
      success: true,
      count: records.length,
      traffic: records,
    });
  } catch (error) {
    return next(error);
  }
};

exports.getTrafficStats = async (req, res, next) => {
  try {
    const [totals, protocolBreakdown, recentSeries] = await Promise.all([
      NetworkTraffic.aggregate([
        {
          $group: {
            _id: null,
            totalIncomingBytes: { $sum: '$incomingBytes' },
            totalOutgoingBytes: { $sum: '$outgoingBytes' },
            totalPackets: { $sum: '$packetsCount' },
            avgBandwidthMbps: { $avg: '$bandwidthMbps' },
            peakBandwidthMbps: { $max: '$bandwidthMbps' },
            anomalousCount: { $sum: { $cond: ['$isAnomalous', 1, 0] } },
            totalEvents: { $sum: 1 },
          },
        },
      ]),
      NetworkTraffic.aggregate([
        {
          $group: {
            _id: '$protocol',
            count: { $sum: 1 },
            totalBytes: { $sum: { $add: ['$incomingBytes', '$outgoingBytes'] } },
          },
        },
        { $sort: { count: -1 } },
      ]),
      NetworkTraffic.find().sort({ recordedAt: -1 }).limit(20),
    ]);

    return res.status(200).json({
      success: true,
      stats: totals[0] || {
        totalIncomingBytes: 0,
        totalOutgoingBytes: 0,
        totalPackets: 0,
        avgBandwidthMbps: 0,
        peakBandwidthMbps: 0,
        anomalousCount: 0,
        totalEvents: 0,
      },
      protocolBreakdown,
      recentSeries: recentSeries.reverse(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Ingests traffic telemetry from an authorized sensor (x-sensor-api-key) or authenticated user.
 * Runs the Node.js intrusion detection rules automatically on every ingested traffic event.
 */
exports.ingestTraffic = async (req, res, next) => {
  try {
    const sourceMode =
      req.authContext === 'sensor' && req.body.sourceMode !== 'simulation' ? 'sensor' : 'simulation';

    const result = await analyzeAndRecordEvent({
      payload: req.body,
      sourceMode,
      thresholds: req.user?.detectionThresholds,
      io: getIO(),
    });

    return res.status(201).json({
      success: true,
      message: result.threatDetected
        ? `Traffic recorded and ${result.alerts.length} security alert(s) triggered.`
        : 'Normal network traffic recorded.',
      sourceMode,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};
