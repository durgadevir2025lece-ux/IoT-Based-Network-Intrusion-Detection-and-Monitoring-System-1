const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Alert title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Alert description is required'],
      trim: true,
    },
    attackType: {
      type: String,
      required: true,
      enum: [
        'Port Scanning',
        'Brute Force / Failed Login',
        'Potential DoS Activity',
        'High Traffic Anomaly',
        'Suspicious Connection',
        'Unauthorized Access',
      ],
    },
    severity: {
      type: String,
      required: true,
      enum: ['Low', 'Medium', 'High', 'Critical'],
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'resolved'],
      default: 'open',
    },
    sourceIp: {
      type: String,
      required: [true, 'Source IP is required'],
      trim: true,
    },
    destinationIp: {
      type: String,
      trim: true,
      default: '',
    },
    targetPort: {
      type: Number,
      default: null,
    },
    protocol: {
      type: String,
      enum: ['TCP', 'UDP', 'HTTP', 'HTTPS', 'MQTT', 'SSH', 'TELNET', 'ICMP', 'DNS', 'OTHER'],
      default: 'TCP',
    },
    device: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Device',
      default: null,
    },
    deviceName: {
      type: String,
      trim: true,
      default: 'Unregistered Endpoint',
    },
    sourceMode: {
      type: String,
      required: true,
      enum: ['sensor', 'simulation'],
      default: 'sensor',
    },
    detectionRule: {
      type: String,
      required: true,
      trim: true,
    },
    evidence: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

alertSchema.index({ severity: 1, status: 1, createdAt: -1 });
alertSchema.index({ sourceMode: 1 });

module.exports = mongoose.model('Alert', alertSchema);
