const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  telegramId:   { type: String, unique: true, sparse: true },
  firstName:    { type: String, required: true },
  lastName:     { type: String, default: '' },
  username:     { type: String, default: '' },
  email:        { type: String, unique: true, sparse: true },
  passwordHash: { type: String },
  role: {
    type:    String,
    enum:    ['superuser', 'teacher', 'student'],
    default: 'student',
  },
  studentId: { type: String },
  group:     { type: String },
  avatar:    { type: String },
  isActive:  { type: Boolean, default: true },
}, { timestamps: true });

userSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.pre('save', async function (next) {
  if (this.isModified('passwordHash') && this.passwordHash) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  }
  next();
});

module.exports = mongoose.model('User', userSchema);