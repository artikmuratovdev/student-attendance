const { Markup } = require('telegraf');

const mainKeyboard = Markup.keyboard([
  ['📋 Yangi sessiya', '✅ Davomiylik'],
  ['📊 Mening davomiyligim', 'ℹ️ Yordam'],
]).resize();

const teacherKeyboard = Markup.keyboard([
  ['📋 Yangi sessiya', '📈 Statistika'],
  ['👥 Talabalar', 'ℹ️ Yordam'],
]).resize();

const studentKeyboard = Markup.keyboard([
  ['✅ Davomiylik'],
  ['📊 Mening davomiyligim', 'ℹ️ Yordam'],
]).resize();

module.exports = { mainKeyboard, teacherKeyboard, studentKeyboard };
