const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'analyst', 'viewer'],
      default: 'analyst',
    },
    organization: {
      type: String,
      trim: true,
      default: 'NetGuard Security Operations',
    },
    notificationPreferences: {
      emailAlerts: { type: Boolean, default: true },
      criticalOnly: { type: Boolean, default: false },
      soundEnabled: { type: Boolean, default: true },
    },
    detectionThresholds: {
      portScanDistinctPorts: { type: Number, default: 8, min: 3, max: 1000 },
      failedLoginLimit: { type: Number, default: 5, min: 2, max: 100 },
      dosPacketsPerSec: { type: Number, default: 500, min: 50, max: 100000 },
      highTrafficMbps: { type: Number, default: 80, min: 5, max: 10000 },
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
