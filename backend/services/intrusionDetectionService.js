const Alert = require('../models/Alert');
const Device = require('../models/Device');
const DetectionLog = require('../models/DetectionLog');
const NetworkTraffic = require('../models/NetworkTraffic');

/**
 * In-memory sliding-window state keyed by sourceIp so multi-event attack patterns
 * (port scans and brute-force login attempts) are detected across sequential packets.
 */
const slidingWindowState = {
  portActivity: new Map(), // sourceIp -> Array<{ port: number, ts: number }>
  failedLogins: new Map(), // sourceIp -> Array<{ ts: number, count: number }>
};

const PORT_WINDOW_MS = 60 * 1000;
const LOGIN_WINDOW_MS = 120 * 1000;

const HIGH_RISK_PORTS = new Map([
  [23, { service: 'Telnet (Unencrypted)', severity: 'High' }],
  [2323, { service: 'Alt Telnet (Mirai-targeted)', severity: 'High' }],
  [445, { service: 'SMB File Sharing', severity: 'High' }],
  [3389, { service: 'RDP Remote Desktop', severity: 'Medium' }],
  [4444, { service: 'Reverse Shell / C2 Port 4444', severity: 'Critical' }],
  [5555, { service: 'Exposed Android Debug Bridge (ADB)', severity: 'High' }],
  [6667, { service: 'IRC Botnet C2 Port', severity: 'High' }],
  [1900, { service: 'SSDP Amplification Vector', severity: 'Medium' }],
  [31337, { service: 'Legacy Backdoor Port 31337', severity: 'Critical' }],
]);

const DEFAULT_THRESHOLDS = {
  portScanDistinctPorts: 8,
  failedLoginLimit: 5,
  dosPacketsPerSec: 500,
  highTrafficMbps: 80,
};

function pruneWindow(entries, windowMs, now) {
  return entries.filter((entry) => now - entry.ts <= windowMs);
}

/**
 * Pure JavaScript rule-based & stateful intrusion detection analyzer.
 * Evaluates traffic metadata against cybersecurity thresholds and returns detected threats.
 */
function evaluateTrafficMetadata(event, thresholds = DEFAULT_THRESHOLDS, device = null) {
  const now = Date.now();
  const cfg = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const findings = [];

  const sourceIp = String(event.sourceIp || '0.0.0.0').trim();
  const destinationIp = String(event.destinationIp || event.deviceIp || '0.0.0.0').trim();
  const destinationPort = Number(event.destinationPort || 0);
  const protocol = String(event.protocol || 'TCP').toUpperCase();
  const packetsPerSecond = Number(event.packetsPerSecond || 0);
  const bandwidthMbps = Number(event.bandwidthMbps || 0);
  const failedLoginCount = Number(event.failedLoginCount || 0);
  const observedPorts = Array.isArray(event.observedPorts)
    ? event.observedPorts.map(Number).filter((p) => p > 0 && p <= 65535)
    : [];

  // 1. Port Scanning Detection (sliding window + batch port array)
  const existingPorts = pruneWindow(
    slidingWindowState.portActivity.get(sourceIp) || [],
    PORT_WINDOW_MS,
    now
  );
  if (destinationPort > 0) {
    existingPorts.push({ port: destinationPort, ts: now });
  }
  for (const p of observedPorts) {
    existingPorts.push({ port: p, ts: now });
  }
  slidingWindowState.portActivity.set(sourceIp, existingPorts);

  const distinctPorts = [...new Set(existingPorts.map((item) => item.port))];
  if (distinctPorts.length >= cfg.portScanDistinctPorts) {
    const severity = distinctPorts.length >= cfg.portScanDistinctPorts * 2 ? 'Critical' : 'High';
    findings.push({
      attackType: 'Port Scanning',
      severity,
      ruleTriggered: 'RULE_PORT_SCAN_SLIDING_WINDOW',
      confidenceScore: Math.min(98, 70 + distinctPorts.length * 2),
      title: `Port Scan Detected from ${sourceIp}`,
      description: `Source IP ${sourceIp} probed ${distinctPorts.length} distinct ports within 60 seconds (threshold: ${cfg.portScanDistinctPorts}).`,
      evidence: {
        distinctPortsCount: distinctPorts.length,
        samplePorts: distinctPorts.slice(0, 15),
        threshold: cfg.portScanDistinctPorts,
      },
    });
  }

  // 2. Repeated Failed Login Attempts / Brute Force Detection
  const existingLogins = pruneWindow(
    slidingWindowState.failedLogins.get(sourceIp) || [],
    LOGIN_WINDOW_MS,
    now
  );
  if (failedLoginCount > 0) {
    existingLogins.push({ ts: now, count: failedLoginCount });
  }
  slidingWindowState.failedLogins.set(sourceIp, existingLogins);

  const totalFailedLogins = existingLogins.reduce((sum, item) => sum + item.count, 0);
  if (totalFailedLogins >= cfg.failedLoginLimit) {
    const severity = totalFailedLogins >= cfg.failedLoginLimit * 2 ? 'Critical' : 'High';
    findings.push({
      attackType: 'Brute Force / Failed Login',
      severity,
      ruleTriggered: 'RULE_REPEATED_FAILED_LOGINS',
      confidenceScore: Math.min(99, 75 + totalFailedLogins * 2),
      title: `Repeated Failed Logins from ${sourceIp}`,
      description: `Detected ${totalFailedLogins} failed authentication attempts targeting ${destinationIp}:${destinationPort || 22} within 120 seconds.`,
      evidence: {
        failedAttempts: totalFailedLogins,
        targetPort: destinationPort || 22,
        threshold: cfg.failedLoginLimit,
      },
    });
  }

  // 3. Potential DoS Activity Detection (packet flood rate)
  if (packetsPerSecond >= cfg.dosPacketsPerSec) {
    const severity = packetsPerSecond >= cfg.dosPacketsPerSec * 2.5 ? 'Critical' : 'High';
    findings.push({
      attackType: 'Potential DoS Activity',
      severity,
      ruleTriggered: 'RULE_PACKET_FLOOD_DOS',
      confidenceScore: Math.min(99, 78 + Math.floor(packetsPerSecond / 100)),
      title: `Potential DoS Packet Flood (${packetsPerSecond} pps)`,
      description: `Abnormal packet rate of ${packetsPerSecond} packets/sec on ${protocol} toward ${destinationIp} exceeds threshold (${cfg.dosPacketsPerSec} pps).`,
      evidence: {
        packetsPerSecond,
        protocol,
        thresholdPps: cfg.dosPacketsPerSec,
      },
    });
  }

  // 4. Unusually High Traffic Volume Detection
  const deviceBandwidthCap = device?.bandwidthLimitMbps
    ? Math.min(cfg.highTrafficMbps, device.bandwidthLimitMbps)
    : cfg.highTrafficMbps;

  if (bandwidthMbps >= deviceBandwidthCap) {
    const severity =
      bandwidthMbps >= deviceBandwidthCap * 2
        ? 'High'
        : bandwidthMbps >= deviceBandwidthCap * 1.4
          ? 'Medium'
          : 'Low';
    findings.push({
      attackType: 'High Traffic Anomaly',
      severity,
      ruleTriggered: 'RULE_HIGH_BANDWIDTH_SPIKE',
      confidenceScore: Math.min(95, 68 + Math.floor((bandwidthMbps / deviceBandwidthCap) * 15)),
      title: `Unusually High Traffic Volume (${bandwidthMbps.toFixed(1)} Mbps)`,
      description: `Bandwidth consumption reached ${bandwidthMbps.toFixed(2)} Mbps (cap: ${deviceBandwidthCap} Mbps), indicating possible exfiltration or flood.`,
      evidence: {
        bandwidthMbps,
        bandwidthLimitMbps: deviceBandwidthCap,
        incomingBytes: Number(event.incomingBytes || 0),
        outgoingBytes: Number(event.outgoingBytes || 0),
      },
    });
  }

  // 5. Suspicious Network Connection Patterns
  const riskyPortInfo = HIGH_RISK_PORTS.get(destinationPort);
  const isSuspiciousFlag = Boolean(event.unusualDestination) || protocol === 'TELNET';
  if (riskyPortInfo || isSuspiciousFlag) {
    const severity = riskyPortInfo?.severity || (protocol === 'TELNET' ? 'High' : 'Medium');
    const reasonText = riskyPortInfo
      ? `Connection targets high-risk port ${destinationPort} (${riskyPortInfo.service})`
      : `Unusual ${protocol} connection pattern flagged toward ${destinationIp}:${destinationPort}`;
    findings.push({
      attackType: 'Suspicious Connection',
      severity,
      ruleTriggered: 'RULE_SUSPICIOUS_PORT_OR_PROTOCOL',
      confidenceScore: riskyPortInfo ? 91 : 78,
      title: `Suspicious Connection on Port ${destinationPort || 'N/A'}`,
      description: `${reasonText} from ${sourceIp} to ${destinationIp}.`,
      evidence: {
        destinationPort,
        protocol,
        serviceRisk: riskyPortInfo?.service || 'Anomalous outbound/protocol pattern',
      },
    });
  }

  return findings;
}

/**
 * Persists traffic telemetry, executes Node.js intrusion rules, logs detection outcomes,
 * creates Alerts for detected threats, updates Device risk/status, and emits Socket.IO events.
 */
async function analyzeAndRecordEvent({ payload, sourceMode = 'sensor', thresholds, io }) {
  const matchedDevice =
    (payload.deviceId && (await Device.findById(payload.deviceId))) ||
    (await Device.findOne({
      $or: [{ ipAddress: payload.deviceIp }, { ipAddress: payload.destinationIp }, { ipAddress: payload.sourceIp }],
    }));

  const deviceIp = payload.deviceIp || matchedDevice?.ipAddress || payload.destinationIp || payload.sourceIp;
  const deviceName = matchedDevice?.name || payload.deviceName || 'IoT Network Endpoint';

  const findings = evaluateTrafficMetadata(payload, thresholds, matchedDevice);
  const isAnomalous = findings.length > 0;
  const anomalyReason = findings.map((f) => f.attackType).join(', ');

  const trafficDoc = await NetworkTraffic.create({
    device: matchedDevice?._id || null,
    deviceIp,
    deviceName,
    incomingBytes: Number(payload.incomingBytes || 0),
    outgoingBytes: Number(payload.outgoingBytes || 0),
    packetsCount: Number(payload.packetsCount || 0),
    packetsPerSecond: Number(payload.packetsPerSecond || 0),
    bandwidthMbps: Number(payload.bandwidthMbps || 0),
    protocol: String(payload.protocol || 'TCP').toUpperCase(),
    sourceIp: payload.sourceIp,
    destinationIp: payload.destinationIp || deviceIp,
    destinationPort: Number(payload.destinationPort || 443),
    failedLoginCount: Number(payload.failedLoginCount || 0),
    isAnomalous,
    anomalyReason,
    sourceMode,
    recordedAt: payload.recordedAt ? new Date(payload.recordedAt) : new Date(),
  });

  const createdAlerts = [];
  const createdLogs = [];

  if (findings.length === 0) {
    const cleanLog = await DetectionLog.create({
      eventType: 'Normal Baseline',
      threatDetected: false,
      severity: 'Info',
      sourceIp: payload.sourceIp,
      destinationIp: payload.destinationIp || deviceIp,
      device: matchedDevice?._id || null,
      deviceName,
      ruleTriggered: 'BASELINE_TRAFFIC_OK',
      confidenceScore: 95,
      summary: `Normal ${String(payload.protocol || 'TCP').toUpperCase()} traffic (${Number(
        payload.bandwidthMbps || 0
      ).toFixed(2)} Mbps, ${Number(payload.packetsPerSecond || 0)} pps) passed all intrusion rules.`,
      metadata: {
        destinationPort: Number(payload.destinationPort || 443),
        bandwidthMbps: Number(payload.bandwidthMbps || 0),
        packetsPerSecond: Number(payload.packetsPerSecond || 0),
      },
      sourceMode,
    });
    createdLogs.push(cleanLog);
  } else {
    for (const finding of findings) {
      const alertDoc = await Alert.create({
        title: finding.title,
        description: finding.description,
        attackType: finding.attackType,
        severity: finding.severity,
        status: 'open',
        sourceIp: payload.sourceIp,
        destinationIp: payload.destinationIp || deviceIp,
        targetPort: Number(payload.destinationPort || 0) || null,
        protocol: String(payload.protocol || 'TCP').toUpperCase(),
        device: matchedDevice?._id || null,
        deviceName,
        sourceMode,
        detectionRule: finding.ruleTriggered,
        evidence: finding.evidence,
      });
      createdAlerts.push(alertDoc);

      const logDoc = await DetectionLog.create({
        eventType: finding.attackType,
        threatDetected: true,
        severity: finding.severity,
        sourceIp: payload.sourceIp,
        destinationIp: payload.destinationIp || deviceIp,
        device: matchedDevice?._id || null,
        deviceName,
        ruleTriggered: finding.ruleTriggered,
        confidenceScore: finding.confidenceScore,
        summary: finding.description,
        metadata: finding.evidence,
        sourceMode,
        alertId: alertDoc._id,
      });
      createdLogs.push(logDoc);
    }
  }

  // Update matched device status & riskScore when real sensor or simulation hits a registered device
  let updatedDevice = null;
  if (matchedDevice) {
    const highestSeverityWeight = findings.reduce((max, f) => {
      const weights = { Low: 15, Medium: 35, High: 65, Critical: 90 };
      return Math.max(max, weights[f.severity] || 0);
    }, 0);

    matchedDevice.lastSeen = new Date();
    if (highestSeverityWeight >= 65) {
      matchedDevice.status = 'compromised';
      matchedDevice.riskScore = Math.min(100, Math.max(matchedDevice.riskScore, highestSeverityWeight));
    } else if (highestSeverityWeight > 0) {
      matchedDevice.riskScore = Math.min(100, Math.max(matchedDevice.riskScore, highestSeverityWeight));
    } else if (matchedDevice.status === 'offline') {
      matchedDevice.status = 'online';
    }
    updatedDevice = await matchedDevice.save();
  }

  if (io) {
    io.emit('traffic:new', trafficDoc);
    for (const alert of createdAlerts) {
      io.emit('alert:new', alert);
    }
    for (const log of createdLogs) {
      io.emit('detection:log', log);
    }
    if (updatedDevice) {
      io.emit('device:updated', updatedDevice);
    }
    io.emit('dashboard:refresh', { timestamp: new Date().toISOString(), sourceMode });
  }

  return {
    traffic: trafficDoc,
    alerts: createdAlerts,
    logs: createdLogs,
    device: updatedDevice,
    threatDetected: createdAlerts.length > 0,
  };
}

function resetSlidingWindowState() {
  slidingWindowState.portActivity.clear();
  slidingWindowState.failedLogins.clear();
}

module.exports = {
  evaluateTrafficMetadata,
  analyzeAndRecordEvent,
  resetSlidingWindowState,
  HIGH_RISK_PORTS,
  DEFAULT_THRESHOLDS,
};
