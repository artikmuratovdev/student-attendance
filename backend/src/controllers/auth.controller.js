const jwt = require('jsonwebtoken');
const User = require('../models/User.model');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// Telegram orqali login
exports.telegramAuth = async (req, res) => {
  const { telegramId, firstName, lastName, username, role } = req.body;
  if (!telegramId || !firstName) {
    return res.status(400).json({ message: 'telegramId va firstName majburiy' });
  }
  let user = await User.findOne({ telegramId });
  if (!user) {
    user = await User.create({ telegramId, firstName, lastName, username, role: role || 'student' });
  }
  res.json({ token: signToken(user._id), user });
};

// Email/password ro'yxatdan o'tish (o'qituvchilar uchun)
exports.register = async (req, res) => {
  const { firstName, lastName, email, password, role } = req.body;
  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ message: 'Email allaqachon mavjud' });
  const user = await User.create({ firstName, lastName, email, passwordHash: password, role: role || 'teacher' });
  res.status(201).json({ token: signToken(user._id), user });
};

// Login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Email yoki parol noto\'g\'ri' });
  }
  res.json({ token: signToken(user._id), user });
};

// Meni ko'rsat
exports.getMe = async (req, res) => res.json(req.user);
