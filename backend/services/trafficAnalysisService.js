const Device = require('../models/Device');
const Alert = require('../models/Alert');
const NetworkTraffic = require('../models/NetworkTraffic');
const DetectionLog = require('../models/DetectionLog');

/**
 * Computes real-time summary KPIs for the Network Security Dashboard.
 */
async function getDashboardSummary() {
  const [
    totalDevices,
    onlineDevices,
    offlineDevices,
    compromisedDevices,
    totalAlerts,
    openAlerts,
    criticalAlerts,
    highAlerts,
    threatsDetected,
    trafficAgg,
    recentAlerts,
    recentTraffic,
  ] = await Promise.all([
    Device.countDocuments(),
    Device.countDocuments({ status: 'online' }),
    Device.countDocuments({ status: 'offline' }),
    Device.countDocuments({ status: 'compromised' }),
    Alert.countDocuments(),
    Alert.countDocuments({ status: { $ne: 'resolved' } }),
    Alert.countDocuments({ severity: 'Critical', status: { $ne: 'resolved' } }),
    Alert.countDocuments({ severity: 'High', status: { $ne: 'resolved' } }),
    DetectionLog.countDocuments({ threatDetected: true }),
    NetworkTraffic.aggregate([
      {
        $group: {
          _id: null,
          totalIncomingBytes: { $sum: '$incomingBytes' },
          totalOutgoingBytes: { $sum: '$outgoingBytes' },
          totalPackets: { $sum: '$packetsCount' },
          avgBandwidthMbps: { $avg: '$bandwidthMbps' },
          peakBandwidthMbps: { $max: '$bandwidthMbps' },
        },
      },
    ]),
    Alert.find().sort({ createdAt: -1 }).limit(6).populate('device', 'name ipAddress deviceType'),
    NetworkTraffic.find().sort({ recordedAt: -1 }).limit(15),
  ]);

  const stats = trafficAgg[0] || {
    totalIncomingBytes: 0,
    totalOutgoingBytes: 0,
    totalPackets: 0,
    avgBandwidthMbps: 0,
    peakBandwidthMbps: 0,
  };

  let securityStatus = 'Secure';
  if (criticalAlerts > 0 || compromisedDevices > 0) {
    securityStatus = 'Critical';
  } else if (highAlerts > 0 || openAlerts >= 3) {
    securityStatus = 'Elevated';
  } else if (openAlerts > 0) {
    securityStatus = 'Guarded';
  }

  return {
    devices: {
      total: totalDevices,
      online: onlineDevices,
      offline: offlineDevices,
      compromised: compromisedDevices,
    },
    alerts: {
      total: totalAlerts,
      open: openAlerts,
      critical: criticalAlerts,
      high: highAlerts,
    },
    threatsDetected,
    securityStatus,
    traffic: {
      totalIncomingBytes: stats.totalIncomingBytes,
      totalOutgoingBytes: stats.totalOutgoingBytes,
      totalPackets: stats.totalPackets,
      avgBandwidthMbps: Number((stats.avgBandwidthMbps || 0).toFixed(2)),
      peakBandwidthMbps: Number((stats.peakBandwidthMbps || 0).toFixed(2)),
    },
    recentAlerts,
    recentTraffic: recentTraffic.reverse(),
  };
}

/**
 * Computes daily and weekly traffic and attack analytics for Recharts and PDF/CSV reports.
 */
async function getAnalyticsData(range = '7d') {
  const days = range === '24h' ? 1 : range === '30d' ? 30 : 7;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [trafficTimeline, alertsBySeverity, attacksByType, sourceBreakdown, topTargetedDevices] =
    await Promise.all([
      NetworkTraffic.aggregate([
        { $match: { recordedAt: { $gte: since } } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: days === 1 ? '%Y-%m-%d %H:00' : '%Y-%m-%d',
                date: '$recordedAt',
              },
            },
            incomingMB: { $sum: { $divide: ['$incomingBytes', 1048576] } },
            outgoingMB: { $sum: { $divide: ['$outgoingBytes', 1048576] } },
            avgBandwidthMbps: { $avg: '$bandwidthMbps' },
            anomalies: { $sum: { $cond: ['$isAnomalous', 1, 0] } },
            events: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Alert.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$attackType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Alert.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$sourceMode', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: '$deviceName',
            alertCount: { $sum: 1 },
            criticalCount: {
              $sum: { $cond: [{ $eq: ['$severity', 'Critical'] }, 1, 0] },
            },
          },
        },
        { $sort: { alertCount: -1 } },
        { $limit: 5 },
      ]),
    ]);

  return {
    range,
    since,
    trafficTimeline: trafficTimeline.map((item) => ({
      period: item._id,
      incomingMB: Number(item.incomingMB.toFixed(2)),
      outgoingMB: Number(item.outgoingMB.toFixed(2)),
      avgBandwidthMbps: Number(item.avgBandwidthMbps.toFixed(2)),
      anomalies: item.anomalies,
      events: item.events,
    })),
    alertsBySeverity: alertsBySeverity.map((item) => ({
      severity: item._id,
      count: item.count,
    })),
    attacksByType: attacksByType.map((item) => ({
      attackType: item._id,
      count: item.count,
    })),
    sourceBreakdown: sourceBreakdown.map((item) => ({
      sourceMode: item._id,
      count: item.count,
    })),
    topTargetedDevices: topTargetedDevices.map((item) => ({
      deviceName: item._id || 'Unregistered Endpoint',
      alertCount: item.alertCount,
      criticalCount: item.criticalCount,
    })),
  };
}

module.exports = {
  getDashboardSummary,
  getAnalyticsData,
};
