const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  method: { type: String, enum: ['qr', 'otp'], required: true },
  markedAt: { type: Date, default: Date.now },
  ipAddress: { type: String },
}, { timestamps: true });

// Bir talaba bir sessiyada faqat bir marta ro'yxatdan o'tishi mumkin
attendanceSchema.index({ session: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
