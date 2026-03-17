const jwt = require('jsonwebtoken');
const User = require('../models/User.model');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// Telegram orqali login — superuser avtomatik belgilanadi
exports.telegramAuth = async (req, res) => {
  try {
    const { telegramId, firstName, lastName, username } = req.body;

    console.log('=== telegramAuth ===');
    console.log('body:', req.body);

    if (!telegramId || !firstName) {
      return res.status(400).json({ message: 'telegramId va firstName majburiy' });
    }

    const superuserIds = (process.env.SUPERUSER_TELEGRAM_IDS || '')
      .split(',')
      .map(id => id.trim())
      .filter(Boolean);

    console.log('superuserIds:', superuserIds);
    console.log('isSuperuser:', superuserIds.includes(telegramId));

    let user = await User.findOne({ telegramId });
    console.log('Mavjud user:', user ? user.role : 'topilmadi');

    if (!user) {
      const isSuperuser = superuserIds.includes(telegramId);
      user = await User.create({
        telegramId,
        firstName,
        lastName:  lastName  || '',
        username:  username  || '',
        role: isSuperuser ? 'superuser' : 'student',
      });
      console.log('Yangi user yaratildi:', user.role);
    } else {
      const isSuperuser = superuserIds.includes(telegramId);
      if (isSuperuser && user.role !== 'superuser') {
        user.role = 'superuser';
        await user.save();
        console.log('Role superuser ga yangilandi');
      } else if (!isSuperuser && user.role === 'superuser') {
        user.role = 'student';
        await user.save();
        console.log('Role student ga qaytarildi');
      }
    }

    const token = signToken(user._id);
    console.log('Token yaratildi, role:', user.role);

    return res.json({ token, user });

  } catch (err) {
    console.error('telegramAuth xatosi:', err.message);
    console.error(err.stack);
    return res.status(500).json({ message: err.message });
  }
};

exports.register = async (req, res) => {
  const { firstName, lastName, email, password, role } = req.body;
  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ message: 'Email allaqachon mavjud' });
  const user = await User.create({
    firstName, lastName, email, passwordHash: password,
    role: role || 'teacher',
  });
  res.status(201).json({ token: signToken(user._id), user });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Email yoki parol noto\'g\'ri' });
  }
  res.json({ token: signToken(user._id), user });
};

exports.getMe = async (req, res) => res.json(req.user);

// Rolni o'zgartirish — faqat o'z rolini (student ↔ teacher kodi bilan)
exports.setRole = async (req, res) => {
  const { role, teacherCode } = req.body;

  if (!['teacher', 'student'].includes(role)) {
    return res.status(400).json({ message: 'Role noto\'g\'ri' });
  }
  // Superuserning rolini o'zgartirish mumkin emas
  if (req.user.role === 'superuser') {
    return res.status(403).json({ message: 'Superuser roli o\'zgartirilmaydi' });
  }

  if (role === 'teacher') {
    const validCode = process.env.TEACHER_SECRET_CODE || 'teacher2024';
    if (teacherCode !== validCode) {
      return res.status(403).json({ message: 'O\'qituvchi kodi noto\'g\'ri ❌' });
    }
  }

  const user = await User.findByIdAndUpdate(
    req.user._id, { role }, { new: true }
  ).select('-passwordHash');

  res.json({ message: `Rol ${role} ga o'zgartirildi`, user });
};

// Superuser: o'qituvchi qo'shish (telegram ID yoki username orqali)
exports.addTeacher = async (req, res) => {
  const { telegramId, firstName, lastName, username } = req.body;

  if (!telegramId && !username) {
    return res.status(400).json({ message: 'telegramId yoki username majburiy' });
  }

  const query = telegramId ? { telegramId } : { username };
  let user = await User.findOne(query);

  if (user) {
    // Mavjud foydalanuvchini o'qituvchi qilish
    if (user.role === 'superuser') {
      return res.status(400).json({ message: 'Superuser rolini o\'zgartirib bo\'lmaydi' });
    }
    user.role = 'teacher';
    if (firstName) user.firstName = firstName;
    if (lastName)  user.lastName  = lastName;
    await user.save();
    return res.json({ message: 'Foydalanuvchi o\'qituvchi qilindi', user, created: false });
  }

  // Yangi o'qituvchi yaratish
  if (!firstName) {
    return res.status(400).json({ message: 'Yangi foydalanuvchi uchun firstName majburiy' });
  }
  user = await User.create({ telegramId, firstName, lastName, username, role: 'teacher' });
  res.status(201).json({ message: 'Yangi o\'qituvchi yaratildi', user, created: true });
};

// Superuser: o'qituvchini o'chirish / talabaga qaytarish
exports.removeTeacher = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'Foydalanuvchi topilmadi' });
  if (user.role === 'superuser') {
    return res.status(403).json({ message: 'Superuser rolini o\'zgartirib bo\'lmaydi' });
  }
  user.role = 'student';
  await user.save();
  res.json({ message: 'O\'qituvchi talabaga qaytarildi', user });
};

// Superuser: barcha o'qituvchilar ro'yxati
exports.listTeachers = async (req, res) => {
  const teachers = await User.find({ role: { $in: ['teacher', 'superuser'] } })
    .select('-passwordHash')
    .sort('-createdAt');
  res.json(teachers);
};