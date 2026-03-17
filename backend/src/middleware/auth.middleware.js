const jwt = require('jsonwebtoken');
const User = require('../models/User.model');

const protect = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token yo\'q' });
  }
  try {
    const decoded = jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-passwordHash');
    if (!req.user) return res.status(401).json({ message: 'Foydalanuvchi topilmadi' });
    next();
  } catch {
    res.status(401).json({ message: 'Token yaroqsiz' });
  }
};

const teacherOnly = (req, res, next) => {
  if (!['teacher', 'superuser'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Faqat o\'qituvchilar uchun' });
  }
  next();
};

const superuserOnly = (req, res, next) => {
  if (req.user?.role !== 'superuser') {
    return res.status(403).json({ message: 'Faqat superuser uchun' });
  }
  next();
};

module.exports = { protect, teacherOnly, superuserOnly };