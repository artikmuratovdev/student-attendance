const Attendance = require('../models/Attendance.model');
const Session = require('../models/Session.model');
const { getRedis } = require('../config/redis');

// QR yoki OTP orqali davomiylik belgilash
exports.markAttendance = async (req, res) => {
  const { sessionId, otp, token, method } = req.body;
  const studentId = req.user._id;
  const redis = getRedis();

  // Sessiyani topish
  const session = await Session.findById(sessionId);
  if (!session || session.status !== 'active') {
    return res.status(400).json({ message: 'Sessiya topilmadi yoki yopilgan' });
  }

  // OTP tekshirish — Redis'dan
  const cachedOTP = await redis.get(`otp:${sessionId}`);
  if (!cachedOTP) {
    return res.status(400).json({ message: 'OTP muddati o\'tgan' });
  }

  if (method === 'otp' && otp !== cachedOTP) {
    return res.status(400).json({ message: 'OTP noto\'g\'ri' });
  }

  if (method === 'qr') {
    const cachedSessionId = await redis.get(`token:${token}`);
    if (!cachedSessionId || cachedSessionId !== String(sessionId)) {
      return res.status(400).json({ message: 'QR token yaroqsiz' });
    }
  }

  // Takroriy ro'yxat tekshirish
  const existing = await Attendance.findOne({ session: sessionId, student: studentId });
  if (existing) {
    return res.status(400).json({ message: 'Siz allaqachon ro\'yxatdan o\'tgansiz' });
  }

  const attendance = await Attendance.create({
    session: sessionId,
    student: studentId,
    method,
    ipAddress: req.ip,
  });

  await attendance.populate('student', 'firstName lastName studentId');
  res.status(201).json({ message: 'Davomiylik belgilandi ✅', attendance });
};

// Talabaning o'z davomiylik tarixi
exports.getMyAttendance = async (req, res) => {
  const records = await Attendance.find({ student: req.user._id })
    .populate('session', 'title subject room startedAt')
    .sort('-markedAt')
    .limit(50);
  res.json(records);
};
