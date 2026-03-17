const Session = require('../models/Session.model');
const Attendance = require('../models/Attendance.model');
const { generateOTP, generateToken, generateQRPayload } = require('../utils/otp.util');
const { getRedis } = require('../config/redis');

const OTP_TTL = 30; // seconds

// Yangi sessiya yaratish
exports.createSession = async (req, res) => {
  console.log('createSession chaqirildi:', req.body);
  console.log('user:', req.user?._id);
  
  const { title, subject, room, group } = req.body;
  const otp = generateOTP();
  const token = generateToken();

  const session = await Session.create({
    title,
    subject,
    room,
    group,
    teacher: req.user._id,
    otp,
    token,
    otpExpiresAt: new Date(Date.now() + OTP_TTL * 1000),
    qrPayload: generateQRPayload(otp, token, 'pending'),
  });

  // OTP ni Redis'ga saqlash
  const redis = getRedis();
  await redis.setex(`otp:${session._id}`, OTP_TTL, otp);
  await redis.setex(`token:${token}`, OTP_TTL, String(session._id));

  // qrPayload ni session ID bilan yangilash
  session.qrPayload = generateQRPayload(otp, token, session._id);
  await session.save();

  res.status(201).json(session);
};

// OTP yangilash (30 soniyada)
exports.refreshOTP = async (req, res) => {
  const session = await Session.findOne({ _id: req.params.id, teacher: req.user._id, status: 'active' });
  if (!session) return res.status(404).json({ message: 'Sessiya topilmadi' });

  const otp = generateOTP();
  const token = generateToken();
  session.otp = otp;
  session.token = token;
  session.otpExpiresAt = new Date(Date.now() + OTP_TTL * 1000);
  session.qrPayload = generateQRPayload(otp, token, session._id);
  await session.save();

  const redis = getRedis();
  await redis.setex(`otp:${session._id}`, OTP_TTL, otp);
  await redis.setex(`token:${token}`, OTP_TTL, String(session._id));

  res.json({ otp, token, qrPayload: session.qrPayload, otpExpiresAt: session.otpExpiresAt });
};

// Sessiyani yopish
exports.closeSession = async (req, res) => {
  const session = await Session.findOneAndUpdate(
    { _id: req.params.id, teacher: req.user._id },
    { status: 'closed', closedAt: new Date() },
    { new: true }
  );
  if (!session) return res.status(404).json({ message: 'Sessiya topilmadi' });
  res.json(session);
};

// Barcha sessiyalar (o'qituvchi uchun)
exports.getMySessions = async (req, res) => {
  const sessions = await Session.find({ teacher: req.user._id }).sort('-createdAt').limit(20);
  res.json(sessions);
};

// Sessiya statistikasi
exports.getSessionStats = async (req, res) => {
  const session = await Session.findById(req.params.id).populate('teacher', 'firstName lastName');
  if (!session) return res.status(404).json({ message: 'Sessiya topilmadi' });
  const attendances = await Attendance.find({ session: session._id }).populate('student', 'firstName lastName studentId group');
  res.json({ session, attendances, count: attendances.length });
};
