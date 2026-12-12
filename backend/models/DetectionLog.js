const mongoose = require('mongoose');

const detectionLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: true,
      enum: [
        'Port Scanning',
        'Brute Force / Failed Login',
        'Potential DoS Activity',
        'High Traffic Anomaly',
        'Suspicious Connection',
        'Normal Baseline',
      ],
    },
    threatDetected: {
      type: Boolean,
      required: true,
      default: false,
    },
    severity: {
      type: String,
      enum: ['Info', 'Low', 'Medium', 'High', 'Critical'],
      default: 'Info',
    },
    sourceIp: {
      type: String,
      required: true,
      trim: true,
    },
    destinationIp: {
      type: String,
      trim: true,
      default: '',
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
    ruleTriggered: {
      type: String,
      required: true,
      trim: true,
    },
    confidenceScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    sourceMode: {
      type: String,
      required: true,
      enum: ['sensor', 'simulation'],
      default: 'sensor',
    },
    alertId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert',
      default: null,
    },
  },
  { timestamps: true }
);

detectionLogSchema.index({ createdAt: -1 });
detectionLogSchema.index({ threatDetected: 1, severity: 1 });

module.exports = mongoose.model('DetectionLog', detectionLogSchema);
