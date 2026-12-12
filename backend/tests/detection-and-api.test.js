const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { io: ioClient } = require('socket.io-client');

const app = require('../app');
const env = require('../config/env');
const { initSocket, getIO } = require('../socket/socketHandler');
const {
  evaluateTrafficMetadata,
  resetSlidingWindowState,
} = require('../services/intrusionDetectionService');

const User = require('../models/User');
const Device = require('../models/Device');
const Alert = require('../models/Alert');
const NetworkTraffic = require('../models/NetworkTraffic');
const DetectionLog = require('../models/DetectionLog');

let httpServer;
let baseUrl;
let token;

test.before(async () => {
  httpServer = http.createServer(app);
  initSocket(httpServer);
  await new Promise((resolve) => {
    httpServer.listen(0, () => {
      baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
      resolve();
    });
  });

  token = jwt.sign({ id: '507f1f77bcf86cd799439011', role: 'analyst' }, env.jwtSecret, {
    expiresIn: '1h',
  });
});

test.after(async () => {
  const io = getIO();
  if (io) await new Promise((resolve) => io.close(resolve));
  if (httpServer) {
    httpServer.closeAllConnections?.();
    await new Promise((resolve) => httpServer.close(resolve));
  }
});

test('1. Pure Node.js detection rules detect all 5 attack categories without false positives', () => {
  resetSlidingWindowState();

  // Normal baseline
  const clean = evaluateTrafficMetadata({
    sourceIp: '192.168.10.20',
    destinationIp: '192.168.10.1',
    destinationPort: 8883,
    protocol: 'MQTT',
    packetsPerSecond: 12,
    bandwidthMbps: 2.5,
    failedLoginCount: 0,
  });
  assert.equal(clean.length, 0);

  // Port Scan across sliding window
  for (const port of [21, 22, 23, 25, 80, 443, 445, 3389]) {
    evaluateTrafficMetadata({
      sourceIp: '203.0.113.55',
      destinationIp: '192.168.10.24',
      destinationPort: port,
      protocol: 'TCP',
      packetsPerSecond: 30,
      bandwidthMbps: 1.5,
    });
  }
  const scanFindings = evaluateTrafficMetadata({
    sourceIp: '203.0.113.55',
    destinationIp: '192.168.10.24',
    destinationPort: 8080,
    protocol: 'TCP',
    packetsPerSecond: 30,
    bandwidthMbps: 1.5,
  });
  assert.ok(scanFindings.some((f) => f.attackType === 'Port Scanning' && f.severity === 'High'));

  // Brute Force / Failed Logins
  const bruteFindings = evaluateTrafficMetadata({
    sourceIp: '198.51.100.77',
    destinationIp: '192.168.10.24',
    destinationPort: 22,
    protocol: 'SSH',
    packetsPerSecond: 15,
    bandwidthMbps: 1.0,
    failedLoginCount: 7,
  });
  assert.ok(bruteFindings.some((f) => f.attackType === 'Brute Force / Failed Login'));

  // Potential DoS Activity
  const dosFindings = evaluateTrafficMetadata({
    sourceIp: '192.0.2.100',
    destinationIp: '192.168.10.24',
    destinationPort: 80,
    protocol: 'UDP',
    packetsPerSecond: 1500,
    bandwidthMbps: 50,
  });
  assert.ok(dosFindings.some((f) => f.attackType === 'Potential DoS Activity' && f.severity === 'Critical'));

  // High Traffic Anomaly
  const bwFindings = evaluateTrafficMetadata({
    sourceIp: '192.168.10.24',
    destinationIp: '198.51.100.200',
    destinationPort: 443,
    protocol: 'HTTPS',
    packetsPerSecond: 200,
    bandwidthMbps: 165,
  });
  assert.ok(bwFindings.some((f) => f.attackType === 'High Traffic Anomaly' && f.severity === 'High'));

  // Suspicious Connection (Telnet / port 4444)
  const suspFindings = evaluateTrafficMetadata({
    sourceIp: '192.168.10.24',
    destinationIp: '203.0.113.199',
    destinationPort: 4444,
    protocol: 'TELNET',
    packetsPerSecond: 20,
    bandwidthMbps: 3,
  });
  assert.ok(suspFindings.some((f) => f.attackType === 'Suspicious Connection' && f.severity === 'Critical'));
});

test('2. Health check, auth guards, and sensor API key validation work properly', async () => {
  const healthRes = await request(app).get('/api/health');
  assert.equal(healthRes.statusCode, 200);
  assert.equal(healthRes.body.status, 'operational');

  const unauthRes = await request(app).get('/api/devices');
  assert.equal(unauthRes.statusCode, 401);

  const badSensorRes = await request(app)
    .post('/api/traffic/ingest')
    .set('x-sensor-api-key', 'wrong-key')
    .send({ sourceIp: '1.2.3.4' });
  assert.equal(badSensorRes.statusCode, 401);
});

test('3. Express REST + Socket.IO pipeline executes end-to-end with mocked persistence', async (t) => {
  const mockUser = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Test Analyst',
    email: 'analyst@netguard.test',
    role: 'analyst',
    organization: 'NetGuard SOC',
    detectionThresholds: {
      portScanDistinctPorts: 8,
      failedLoginLimit: 5,
      dosPacketsPerSec: 500,
      highTrafficMbps: 80,
    },
  };

  const mockDevice = {
    _id: '507f1f77bcf86cd799439022',
    name: 'Lobby Camera 01',
    ipAddress: '192.168.10.24',
    deviceType: 'Smart Camera',
    status: 'online',
    riskScore: 0,
    bandwidthLimitMbps: 60,
    save: async function save() {
      return this;
    },
  };

  t.mock.method(User, 'findById', () => ({
    select: async () => mockUser,
  }));
  t.mock.method(Device, 'find', () => ({
    sort: () => ({ limit: async () => [mockDevice] }),
  }));
  t.mock.method(Device, 'findById', async () => mockDevice);
  t.mock.method(Device, 'findOne', async () => mockDevice);
  t.mock.method(NetworkTraffic, 'create', async (doc) => ({ _id: 'tr1', ...doc }));
  t.mock.method(Alert, 'create', async (doc) => ({ _id: 'al1', ...doc }));
  t.mock.method(DetectionLog, 'create', async (doc) => ({ _id: 'dl1', ...doc }));

  const socket = ioClient(baseUrl, { auth: { token }, transports: ['websocket'] });
  try {
    const socketAlertPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Socket timeout')), 4000);
      socket.on('alert:new', (alert) => {
        clearTimeout(timer);
        resolve(alert);
      });
    });

    await new Promise((resolve) => socket.on('connect', resolve));

    const sensorRes = await request(app)
      .post('/api/traffic/ingest')
      .set('x-sensor-api-key', env.sensorApiKey)
      .send({
        deviceIp: '192.168.10.24',
        sourceIp: '192.168.10.24',
        destinationIp: '198.51.100.88',
        destinationPort: 4444,
        protocol: 'TELNET',
        incomingBytes: 12000,
        outgoingBytes: 64000,
        packetsCount: 150,
        packetsPerSecond: 40,
        bandwidthMbps: 5.5,
      });

    assert.equal(sensorRes.statusCode, 201);
    assert.equal(sensorRes.body.sourceMode, 'sensor');
    assert.equal(sensorRes.body.threatDetected, true);

    const emittedAlert = await socketAlertPromise;
    assert.equal(emittedAlert.sourceMode, 'sensor');
    assert.equal(emittedAlert.attackType, 'Suspicious Connection');

    const simRes = await request(app)
      .post('/api/detection/simulate')
      .set('Authorization', `Bearer ${token}`)
      .send({ scenarioType: 'dos_flood', deviceId: mockDevice._id });

    assert.equal(simRes.statusCode, 201);
    assert.equal(simRes.body.sourceMode, 'simulation');
    assert.ok(simRes.body.alerts.some((a) => a.attackType === 'Potential DoS Activity'));
  } finally {
    socket.disconnect();
  }
});
