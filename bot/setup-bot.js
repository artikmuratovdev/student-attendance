/**
 * setup-bot.js — Botni BotFather orqali sozlash scripti
 *
 * Ishlatish: node setup-bot.js
 *
 * Bu script quyidagilarni bajaradi:
 *  1. Bot buyruqlarini o'rnatish (setMyCommands)
 *  2. Menu tugmasini WebApp ga ulash (setChatMenuButton)
 *  3. Bot tavsifini yangilash
 */
require('dotenv').config({ path: '../.env' });
const { Telegraf } = require('telegraf');

const bot = new Telegraf(process.env.BOT_TOKEN);
const WEBAPP_URL = process.env.WEBAPP_URL;

async function setup() {
  console.log('🔧 Bot sozlanmoqda...\n');

  // ── 1. Buyruqlar ro'yxati ──────────────────────────────────────────────────
  await bot.telegram.setMyCommands([
    { command: 'start',       description: 'Botni ishga tushirish' },
    { command: 'help',        description: 'Yordam' },
    { command: 'new_session', description: "Yangi dars sessiyasini boshlash (o'qituvchi)" },
    { command: 'attendance',  description: 'Davomiylikni belgilash (talaba)' },
    { command: 'my_history',  description: 'Davomiylik tarixim' },
    { command: 'stats',       description: 'Statistika' },
  ]);
  console.log('✅ Buyruqlar o\'rnatildi');

  // ── 2. Menu tugmasi → WebApp ───────────────────────────────────────────────
  if (WEBAPP_URL) {
    await bot.telegram.callApi('setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: '📊 Boshqaruv paneli',
        web_app: { url: WEBAPP_URL },
      },
    });
    console.log('✅ Menu tugmasi WebApp ga ulandi:', WEBAPP_URL);
  } else {
    console.warn('⚠️  WEBAPP_URL topilmadi — menu tugmasi sozlanmadi');
  }

  // ── 3. Bot tavsifi ────────────────────────────────────────────────────────
  await bot.telegram.setMyDescription(
    '🎓 Student Attendance — real-time talabalar davomiyligini QR va OTP orqali belgilash tizimi.'
  );
  await bot.telegram.setMyShortDescription('Real-time davomiylik tizimi 📊');
  console.log('✅ Bot tavsifi yangilandi');

  console.log('\n🎉 Bot muvaffaqiyatli sozlandi!');
  console.log('\n📌 BotFather da qo\'lda bajarish kerak bo\'lgan qadamlar:');
  console.log('   1. /setdomain → WEBAPP_URL domenini qo\'shing');
  console.log('   2. /setinline → Inline rejimini yoqing');
  console.log('   3. /setprivacy → "Disable" qiling (guruh xabarlarini o\'qish uchun)');

  process.exit(0);
}

setup().catch(err => {
  console.error('❌ Xatolik:', err.message);
  process.exit(1);
});
