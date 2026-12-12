const DetectionLog = require('../models/DetectionLog');
const {
  analyzeAndRecordEvent,
  resetSlidingWindowState,
  DEFAULT_THRESHOLDS,
  HIGH_RISK_PORTS,
} = require('../services/intrusionDetectionService');
const { runSimulationScenario } = require('../services/simulationService');
const { getIO } = require('../socket/socketHandler');

exports.analyzeTelemetry = async (req, res, next) => {
  try {
    const requestedMode = req.body.sourceMode === 'simulation' ? 'simulation' : 'sensor';
    const sourceMode = req.authContext === 'sensor' ? requestedMode : 'simulation';

    const result = await analyzeAndRecordEvent({
      payload: req.body,
      sourceMode,
      thresholds: req.user?.detectionThresholds,
      io: getIO(),
    });

    return res.status(201).json({
      success: true,
      message: result.threatDetected
        ? `Intrusion detected: ${result.alerts.map((a) => a.attackType).join(', ')}`
        : 'Traffic metadata analyzed: no intrusion detected.',
      sourceMode,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

exports.simulateAttack = async (req, res, next) => {
  try {
    const { scenarioType = 'port_scan', deviceId = null } = req.body;
    const validScenarios = [
      'port_scan',
      'brute_force',
      'dos_flood',
      'high_traffic',
      'suspicious_connection',
      'normal_traffic',
    ];

    if (!validScenarios.includes(scenarioType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid scenarioType. Supported scenarios: ${validScenarios.join(', ')}`,
      });
    }

    const result = await runSimulationScenario({
      scenarioType,
      deviceId,
      thresholds: req.user?.detectionThresholds,
      io: getIO(),
    });

    return res.status(201).json({
      success: true,
      message: result.threatDetected
        ? `[SIMULATED DEMO] Triggered ${result.alerts.length} alert(s) via Node.js detection rules.`
        : '[SIMULATED DEMO] Baseline traffic verified with no threat alerts.',
      scenarioType,
      sourceMode: 'simulation',
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

exports.getDetectionLogs = async (req, res, next) => {
  try {
    const { threatOnly, sourceMode, limit = 60 } = req.query;
    const filter = {};
    if (threatOnly === 'true') filter.threatDetected = true;
    if (sourceMode && sourceMode !== 'all') filter.sourceMode = sourceMode;

    const logs = await DetectionLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 60, 300))
      .populate('device', 'name ipAddress deviceType');

    return res.status(200).json({
      success: true,
      count: logs.length,
      logs,
      engineConfig: {
        engineType: 'Node.js Pure JavaScript Rule & Sliding-Window Engine',
        thresholds: req.user?.detectionThresholds || DEFAULT_THRESHOLDS,
        monitoredRiskPorts: Array.from(HIGH_RISK_PORTS.entries()).map(([port, info]) => ({
          port,
          ...info,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

exports.resetDetectionState = async (req, res) => {
  resetSlidingWindowState();
  return res.status(200).json({
    success: true,
    message: 'In-memory sliding-window detection state reset successfully.',
  });
};
