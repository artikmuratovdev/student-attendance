const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  title: { type: String, required: true },
  subject: { type: String },
  room: { type: String },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  group: { type: String },
  token: { type: String, required: true, unique: true },
  otp: { type: String, required: true },
  otpExpiresAt: { type: Date, required: true },
  qrPayload: { type: String },
  status: { type: String, enum: ['active', 'closed'], default: 'active' },
  startedAt: { type: Date, default: Date.now },
  closedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('Session', sessionSchema);
