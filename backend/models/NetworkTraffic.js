const mongoose = require('mongoose');

const networkTrafficSchema = new mongoose.Schema(
  {
    device: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Device',
      default: null,
    },
    deviceIp: {
      type: String,
      required: [true, 'Device IP is required'],
      trim: true,
    },
    deviceName: {
      type: String,
      trim: true,
      default: 'IoT Gateway',
    },
    incomingBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    outgoingBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    packetsCount: {
      type: Number,
      required: true,
      min: 0,
    },
    packetsPerSecond: {
      type: Number,
      required: true,
      min: 0,
    },
    bandwidthMbps: {
      type: Number,
      required: true,
      min: 0,
    },
    protocol: {
      type: String,
      enum: ['TCP', 'UDP', 'HTTP', 'HTTPS', 'MQTT', 'SSH', 'TELNET', 'ICMP', 'DNS', 'OTHER'],
      default: 'TCP',
    },
    sourceIp: {
      type: String,
      required: true,
      trim: true,
    },
    destinationIp: {
      type: String,
      required: true,
      trim: true,
    },
    destinationPort: {
      type: Number,
      min: 0,
      max: 65535,
      default: 443,
    },
    failedLoginCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    isAnomalous: {
      type: Boolean,
      default: false,
    },
    anomalyReason: {
      type: String,
      trim: true,
      default: '',
    },
    sourceMode: {
      type: String,
      required: true,
      enum: ['sensor', 'simulation'],
      default: 'sensor',
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

networkTrafficSchema.index({ recordedAt: -1 });
networkTrafficSchema.index({ deviceIp: 1, recordedAt: -1 });

module.exports = mongoose.model('NetworkTraffic', networkTrafficSchema);
