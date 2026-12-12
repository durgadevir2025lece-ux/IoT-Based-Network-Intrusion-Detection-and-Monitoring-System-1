const Device = require('../models/Device');
const { analyzeAndRecordEvent } = require('./intrusionDetectionService');

/**
 * Builds deterministic simulated IoT traffic payloads for demonstration and verification.
 * Every simulated record is explicitly tagged with sourceMode: 'simulation' so it is never
 * confused with live sensor telemetry.
 */
async function buildSimulationPayload(scenarioType, targetDeviceId = null) {
  const registeredDevices = await Device.find().sort({ createdAt: 1 }).limit(10);
  const targetDevice =
    (targetDeviceId && registeredDevices.find((d) => String(d._id) === String(targetDeviceId))) ||
    registeredDevices[0] ||
    null;

  const deviceIp = targetDevice?.ipAddress || '192.168.10.24';
  const deviceName = targetDevice?.name || 'Demo Smart Camera #01';

  const scenarios = {
    port_scan: {
      deviceId: targetDevice?._id || null,
      deviceIp,
      deviceName,
      sourceIp: '203.0.113.45',
      destinationIp: deviceIp,
      destinationPort: 22,
      observedPorts: [21, 22, 23, 25, 80, 443, 445, 1883, 3389, 8080, 8443],
      protocol: 'TCP',
      incomingBytes: 18400,
      outgoingBytes: 6200,
      packetsCount: 240,
      packetsPerSecond: 48,
      bandwidthMbps: 4.6,
      failedLoginCount: 0,
    },
    brute_force: {
      deviceId: targetDevice?._id || null,
      deviceIp,
      deviceName,
      sourceIp: '198.51.100.77',
      destinationIp: deviceIp,
      destinationPort: 22,
      protocol: 'SSH',
      incomingBytes: 42000,
      outgoingBytes: 19500,
      packetsCount: 310,
      packetsPerSecond: 24,
      bandwidthMbps: 3.1,
      failedLoginCount: 9,
    },
    dos_flood: {
      deviceId: targetDevice?._id || null,
      deviceIp,
      deviceName,
      sourceIp: '192.0.2.150',
      destinationIp: deviceIp,
      destinationPort: 80,
      protocol: 'UDP',
      incomingBytes: 12400000,
      outgoingBytes: 380000,
      packetsCount: 22000,
      packetsPerSecond: 1650,
      bandwidthMbps: 98.4,
      failedLoginCount: 0,
    },
    high_traffic: {
      deviceId: targetDevice?._id || null,
      deviceIp,
      deviceName,
      sourceIp: deviceIp,
      destinationIp: '198.51.100.200',
      destinationPort: 443,
      protocol: 'HTTPS',
      incomingBytes: 1450000,
      outgoingBytes: 18200000,
      packetsCount: 8400,
      packetsPerSecond: 320,
      bandwidthMbps: 142.5,
      failedLoginCount: 0,
    },
    suspicious_connection: {
      deviceId: targetDevice?._id || null,
      deviceIp,
      deviceName,
      sourceIp: deviceIp,
      destinationIp: '203.0.113.199',
      destinationPort: 4444,
      protocol: 'TELNET',
      incomingBytes: 94000,
      outgoingBytes: 168000,
      packetsCount: 410,
      packetsPerSecond: 32,
      bandwidthMbps: 6.8,
      failedLoginCount: 0,
      unusualDestination: true,
    },
    normal_traffic: {
      deviceId: targetDevice?._id || null,
      deviceIp,
      deviceName,
      sourceIp: deviceIp,
      destinationIp: '192.168.10.1',
      destinationPort: 8883,
      protocol: 'MQTT',
      incomingBytes: 14200,
      outgoingBytes: 18900,
      packetsCount: 45,
      packetsPerSecond: 12,
      bandwidthMbps: 2.4,
      failedLoginCount: 0,
    },
  };

  return scenarios[scenarioType] || scenarios.normal_traffic;
}

async function runSimulationScenario({ scenarioType, deviceId, thresholds, io }) {
  const payload = await buildSimulationPayload(scenarioType, deviceId);
  return analyzeAndRecordEvent({
    payload,
    sourceMode: 'simulation',
    thresholds,
    io,
  });
}

module.exports = {
  buildSimulationPayload,
  runSimulationScenario,
};
