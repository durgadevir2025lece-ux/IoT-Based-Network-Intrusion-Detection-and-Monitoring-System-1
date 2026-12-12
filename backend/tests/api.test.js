const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const env = require('../config/env');
const { initSocket, getIO } = require('../socket/socketHandler');
const { resetSlidingWindowState } = require('../services/intrusionDetectionService');

let mongoServer;
let httpServer;
let baseUrl;
let token;
let createdDeviceId;
let createdAlertId;

test.before(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  httpServer = http.createServer(app);
  initSocket(httpServer);

  await new Promise((resolve) => {
    httpServer.listen(0, () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
  const io = getIO();
  if (io) await new Promise((resolve) => io.close(resolve));
  if (httpServer) {
    httpServer.closeAllConnections?.();
    await new Promise((resolve) => httpServer.close(resolve));
  }
});

test('1. Health endpoint returns operational status', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.status, 'operational');
});

test('2. Auth register, login, profile, and protected route guard', async () => {
  const unauthRes = await request(app).get('/api/devices');
  assert.equal(unauthRes.statusCode, 401);

  const registerRes = await request(app).post('/api/auth/register').send({
    name: 'Aarav Patel',
    email: 'aarav@netguard.test',
    password: 'StrongPassword123',
    organization: 'CyberLab SOC',
  });
  assert.equal(registerRes.statusCode, 201);
  assert.ok(registerRes.body.token);

  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'aarav@netguard.test',
    password: 'StrongPassword123',
  });
  assert.equal(loginRes.statusCode, 200);
  assert.ok(loginRes.body.token);
  token = loginRes.body.token;

  const meRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(meRes.statusCode, 200);
  assert.equal(meRes.body.user.email, 'aarav@netguard.test');
});

test('3. IoT Device Management CRUD works end-to-end', async () => {
  const createRes = await request(app)
    .post('/api/devices')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Lobby Camera 01',
      ipAddress: '192.168.10.24',
      macAddress: 'AA:BB:CC:DD:EE:01',
      deviceType: 'Smart Camera',
      location: 'Main Lobby',
      firmwareVersion: 'v2.4.1',
      bandwidthLimitMbps: 60,
    });

  assert.equal(createRes.statusCode, 201);
  assert.equal(createRes.body.device.name, 'Lobby Camera 01');
  createdDeviceId = createRes.body.device._id;

  const listRes = await request(app)
    .get('/api/devices')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.body.count, 1);

  const updateRes = await request(app)
    .put(`/api/devices/${createdDeviceId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ location: 'North Gate', status: 'online' });
  assert.equal(updateRes.statusCode, 200);
  assert.equal(updateRes.body.device.location, 'North Gate');
});

test('4. Node.js intrusion detection catches simulated attacks and tags sourceMode=simulation', async () => {
  resetSlidingWindowState();

  const portScanRes = await request(app)
    .post('/api/detection/simulate')
    .set('Authorization', `Bearer ${token}`)
    .send({ scenarioType: 'port_scan', deviceId: createdDeviceId });

  assert.equal(portScanRes.statusCode, 201);
  assert.equal(portScanRes.body.threatDetected, true);
  assert.equal(portScanRes.body.sourceMode, 'simulation');
  assert.equal(portScanRes.body.alerts[0].attackType, 'Port Scanning');
  createdAlertId = portScanRes.body.alerts[0]._id;

  const bruteRes = await request(app)
    .post('/api/detection/simulate')
    .set('Authorization', `Bearer ${token}`)
    .send({ scenarioType: 'brute_force', deviceId: createdDeviceId });
  assert.equal(bruteRes.statusCode, 201);
  assert.equal(bruteRes.body.alerts[0].attackType, 'Brute Force / Failed Login');

  const dosRes = await request(app)
    .post('/api/detection/simulate')
    .set('Authorization', `Bearer ${token}`)
    .send({ scenarioType: 'dos_flood', deviceId: createdDeviceId });
  assert.equal(dosRes.statusCode, 201);
  assert.ok(dosRes.body.alerts.some((a) => a.attackType === 'Potential DoS Activity'));

  const normalRes = await request(app)
    .post('/api/detection/simulate')
    .set('Authorization', `Bearer ${token}`)
    .send({ scenarioType: 'normal_traffic', deviceId: createdDeviceId });
  assert.equal(normalRes.statusCode, 201);
  assert.equal(normalRes.body.threatDetected, false);
});

test('5. Authorized sensor telemetry ingestion tags sourceMode=sensor and emits Socket.IO alerts', async () => {
  const socket = ioClient(baseUrl, {
    auth: { token },
    transports: ['websocket'],
  });
  try {
    const receivedAlertPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for alert:new')), 4000);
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
        failedLoginCount: 0,
      });

    assert.equal(sensorRes.statusCode, 201);
    assert.equal(sensorRes.body.sourceMode, 'sensor');
    assert.equal(sensorRes.body.threatDetected, true);

    const socketAlert = await receivedAlertPromise;
    assert.equal(socketAlert.sourceMode, 'sensor');
    assert.equal(socketAlert.attackType, 'Suspicious Connection');
  } finally {
    socket.disconnect();
  }
});

test('6. Alert resolution, analytics, settings, and device deletion work', async () => {
  const resolveRes = await request(app)
    .patch(`/api/alerts/${createdAlertId}/resolve`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'resolved', resolutionNotes: 'Blocked scanner IP on firewall' });
  assert.equal(resolveRes.statusCode, 200);
  assert.equal(resolveRes.body.alert.status, 'resolved');

  const dashRes = await request(app)
    .get('/api/analytics/dashboard')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(dashRes.statusCode, 200);
  assert.equal(dashRes.body.dashboard.devices.total, 1);
  assert.ok(dashRes.body.dashboard.alerts.total >= 4);

  const analyticsRes = await request(app)
    .get('/api/analytics?range=7d')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(analyticsRes.statusCode, 200);
  assert.ok(Array.isArray(analyticsRes.body.analytics.attacksByType));

  const settingsRes = await request(app)
    .put('/api/settings')
    .set('Authorization', `Bearer ${token}`)
    .send({
      organization: 'Updated SOC Team',
      detectionThresholds: { portScanDistinctPorts: 10 },
    });
  assert.equal(settingsRes.statusCode, 200);
  assert.equal(settingsRes.body.settings.detectionThresholds.portScanDistinctPorts, 10);

  const deleteRes = await request(app)
    .delete(`/api/devices/${createdDeviceId}`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(deleteRes.statusCode, 200);
});
