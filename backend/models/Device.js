const mongoose = require('mongoose');

const ipv4Or6Regex = /^((\d{1,3}\.){3}\d{1,3}|([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4})$/;

const deviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Device name is required'],
      trim: true,
      minlength: [2, 'Device name must be at least 2 characters'],
      maxlength: [100, 'Device name cannot exceed 100 characters'],
    },
    ipAddress: {
      type: String,
      required: [true, 'Device IP address is required'],
      unique: true,
      trim: true,
      match: [ipv4Or6Regex, 'Please provide a valid IPv4 or IPv6 address'],
    },
    macAddress: {
      type: String,
      trim: true,
      default: '',
    },
    deviceType: {
      type: String,
      required: [true, 'Device type is required'],
      enum: [
        'Smart Camera',
        'Smart Thermostat',
        'IoT Gateway',
        'Industrial Sensor',
        'Smart Lock',
        'Router / Switch',
        'Medical IoT',
        'Other',
      ],
    },
    location: {
      type: String,
      trim: true,
      default: 'Zone A',
    },
    firmwareVersion: {
      type: String,
      trim: true,
      default: 'v1.0.0',
    },
    status: {
      type: String,
      enum: ['online', 'offline', 'compromised'],
      default: 'online',
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    bandwidthLimitMbps: {
      type: Number,
      min: 1,
      default: 100,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

deviceSchema.index({ status: 1 });
deviceSchema.index({ deviceType: 1 });

module.exports = mongoose.model('Device', deviceSchema);
