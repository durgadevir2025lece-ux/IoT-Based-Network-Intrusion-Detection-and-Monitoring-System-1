const Alert = require('../models/Alert');
const Device = require('../models/Device');
const { getDashboardSummary, getAnalyticsData } = require('../services/trafficAnalysisService');

exports.getDashboard = async (req, res, next) => {
  try {
    const summary = await getDashboardSummary();
    return res.status(200).json({
      success: true,
      dashboard: summary,
    });
  } catch (error) {
    return next(error);
  }
};

exports.getAnalytics = async (req, res, next) => {
  try {
    const range = ['24h', '7d', '30d'].includes(req.query.range) ? req.query.range : '7d';
    const analytics = await getAnalyticsData(range);
    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    return next(error);
  }
};

exports.exportReportData = async (req, res, next) => {
  try {
    const range = ['24h', '7d', '30d'].includes(req.query.range) ? req.query.range : '7d';
    const [analytics, alerts, devices] = await Promise.all([
      getAnalyticsData(range),
      Alert.find().sort({ createdAt: -1 }).limit(200).lean(),
      Device.find().sort({ createdAt: -1 }).lean(),
    ]);

    return res.status(200).json({
      success: true,
      generatedAt: new Date().toISOString(),
      generatedBy: req.user?.name || 'NetGuard Analyst',
      range,
      analytics,
      alerts,
      devices,
    });
  } catch (error) {
    return next(error);
  }
};
