const router = require('express').Router();
const User = require('../models/User.model');
const { protect, teacherOnly } = require('../middleware/auth.middleware');

router.use(protect);

// Barcha talabalar (o'qituvchi uchun)
router.get('/', teacherOnly, async (req, res) => {
  const { group } = req.query;
  const filter = { role: 'student' };
  if (group) filter.group = group;
  const users = await User.find(filter).select('-passwordHash');
  res.json(users);
});

// Profil yangilash
router.patch('/me', async (req, res) => {
  const { firstName, lastName, studentId, group } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { firstName, lastName, studentId, group },
    { new: true }
  ).select('-passwordHash');
  res.json(user);
});

module.exports = router;
