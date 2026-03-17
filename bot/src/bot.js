require('dotenv').config({ path: '../.env' });
const { Telegraf, Markup, session } = require('telegraf');
const crypto = require('crypto');
const api = require('./utils/api.util');

const bot = new Telegraf(process.env.BOT_TOKEN);
const WEBAPP_URL = process.env.WEBAPP_URL;

// ─── Session middleware ───────────────────────────────────────────────────────
bot.use(session({ defaultSession: () => ({ token: null, user: null, state: null, draft: null }) }));

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Telegram WebApp initData HMAC tekshiruvi */
function verifyInitData(initData) {
  if (!initData) return false;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    params.delete('hash');
    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');
    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(process.env.BOT_TOKEN)
      .digest();
    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');
    return expectedHash === hash;
  } catch {
    return false;
  }
}

/** Token bilan WebApp URL yaratish */
function makeWebAppUrl(path, token, extra = {}) {
  const params = new URLSearchParams({ token, ...extra });
  return `${WEBAPP_URL}${path}?${params.toString()}`;
}

/** Foydalanuvchini autentifikatsiya qilish */
async function ensureAuth(ctx) {
  if (ctx.session.token && ctx.session.user) return true;
  try {
    const { id, first_name, last_name, username } = ctx.from;
    const { token, user } = await api.telegramAuth({
      telegramId: String(id),
      firstName: first_name,
      lastName: last_name || '',
      username: username || '',
    });
    ctx.session.token = token;
    ctx.session.user = user;
    return true;
  } catch (err) {
    console.error('Auth error:', err.message);
    await ctx.reply('❌ Autentifikatsiyada xatolik. /start ni qayta yuboring.');
    return false;
  }
}

// ─── Menyular ─────────────────────────────────────────────────────────────────
const teacherMenu = () =>
  Markup.keyboard([
    ['📋 Yangi sessiya', '📊 Statistika'],
    ['👥 Talabalar',     '⚙️ Sozlamalar'],
    ['ℹ️ Yordam'],
  ]).resize();

const studentMenu = () =>
  Markup.keyboard([
    ['✅ Davomiylikni belgilash'],
    ['📊 Mening davomiyligim', 'ℹ️ Yordam'],
  ]).resize();

// ─── /start ──────────────────────────────────────────────────────────────────
bot.start(async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  const { user } = ctx.session;
  const isTeacher = user.role === 'teacher';

  await ctx.replyWithHTML(
    `👋 Salom, <b>${ctx.from.first_name}</b>!\n\n` +
    `🎓 <b>Student Attendance</b> — real-time davomiylik tizimi\n\n` +
    (isTeacher
      ? `👨‍🏫 Siz <b>o'qituvchi</b> sifatida kirdiniz.\n📋 Yangi dars boshlash uchun quyidagi tugmani bosing.`
      : `🎒 Siz <b>talaba</b> sifatida kirdiniz.\n✅ Davomiylikni belgilash uchun quyidagi tugmani bosing.`),
    isTeacher ? teacherMenu() : studentMenu()
  );
});

// ─── O'qituvchi: Yangi sessiya ────────────────────────────────────────────────
bot.hears('📋 Yangi sessiya', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  if (ctx.session.user?.role !== 'teacher') {
    return ctx.reply('⛔ Bu funksiya faqat o\'qituvchilar uchun.');
  }
  ctx.session.state = 'awaiting_title';
  await ctx.replyWithHTML(
    '📝 <b>Yangi sessiya yaratish</b>\n\nDars nomini kiriting:\n<i>Misol: Algoritm asoslari</i>',
    Markup.keyboard([['❌ Bekor qilish']]).resize()
  );
});

// ─── Matn handler: wizard ─────────────────────────────────────────────────────
bot.on('text', async (ctx) => {
  const { state } = ctx.session;
  const text = ctx.message.text;

  // Bekor qilish
  if (text === '❌ Bekor qilish') {
    ctx.session.state = null;
    ctx.session.draft = null;
    const isTeacher = ctx.session.user?.role === 'teacher';
    return ctx.reply('Bekor qilindi.', isTeacher ? teacherMenu() : studentMenu());
  }

  // 1-qadam: dars nomi
  if (state === 'awaiting_title') {
    ctx.session.draft = { title: text };
    ctx.session.state = 'awaiting_room';
    return ctx.replyWithHTML(
      `✅ Nom: <b>${text}</b>\n\nXona raqamini kiriting:`,
      Markup.keyboard([["— O'tkazib yuborish —"], ['❌ Bekor qilish']]).resize()
    );
  }

  // 2-qadam: xona
  if (state === 'awaiting_room') {
    ctx.session.draft.room = text === "— O'tkazib yuborish —" ? '' : text;
    ctx.session.state = 'awaiting_group';
    return ctx.replyWithHTML(
      `✅ Xona: <b>${ctx.session.draft.room || '—'}</b>\n\nGuruh nomini kiriting:\n<i>Misol: CS-301</i>`,
      Markup.keyboard([["— O'tkazib yuborish —"], ['❌ Bekor qilish']]).resize()
    );
  }

  // 3-qadam: guruh → sessiya yaratish
  if (state === 'awaiting_group') {
    ctx.session.draft.group = text === "— O'tkazib yuborish —" ? '' : text;
    ctx.session.state = null;

    const { draft, token } = ctx.session;
    try {
      const sess = await api.createSession(token, draft);
      ctx.session.draft = null;

      const manageUrl = makeWebAppUrl(`/session/${sess._id}`, token);

      await ctx.replyWithHTML(
        `🟢 <b>Sessiya boshlandi!</b>\n\n` +
        `📚 <b>${sess.title}</b>\n` +
        `📍 ${sess.room || '—'} · 👥 ${sess.group || '—'}\n\n` +
        `🔑 OTP: <code>${sess.otp}</code>\n` +
        `⏱ Har 30 soniyada avtomatik yangilanadi\n\n` +
        `Boshqarish uchun quyidagi tugmani bosing 👇`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '🖥 Sessiyani boshqarish', web_app: { url: manageUrl } }],
              [{ text: '📤 Talabalar uchun ulashish', switch_inline_query: `join_${sess._id}` }],
              [{ text: '❌ Sessiyani yopish', callback_data: `close:${sess._id}` }],
            ],
          },
        }
      );
      await ctx.reply('Boshqaruv paneli:', teacherMenu());
    } catch (err) {
      console.error(err);
      ctx.session.state = null;
      ctx.session.draft = null;
      await ctx.reply('❌ Sessiya yaratishda xatolik.', teacherMenu());
    }
  }
});

// ─── Sessiyani yopish (callback) ──────────────────────────────────────────────
bot.action(/^close:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sessionId = ctx.match[1];
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  try {
    const stats = await api.getSessionStats(ctx.session.token, sessionId);
    await api.closeSession(ctx.session.token, sessionId);
    await ctx.editMessageText(
      `✅ <b>Sessiya yopildi</b>\n\n📚 ${stats.session.title}\n👥 Qatnashchilar: <b>${stats.count} ta</b>`,
      { parse_mode: 'HTML' }
    );
  } catch {
    await ctx.editMessageText('❌ Sessiyani yopishda xatolik.');
  }
});

// ─── Talaba: Davomiylikni belgilash ──────────────────────────────────────────
bot.hears('✅ Davomiylikni belgilash', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  const url = makeWebAppUrl('/', ctx.session.token, { mode: 'student' });
  await ctx.reply(
    '📱 QR kodni skanerlash yoki OTP kiritish uchun tugmani bosing:',
    {
      reply_markup: {
        inline_keyboard: [[
          { text: '📷 Davomiylikni belgilash', web_app: { url } },
        ]],
      },
    }
  );
});

// ─── Talaba: Davomiylik tarixi ────────────────────────────────────────────────
bot.hears('📊 Mening davomiyligim', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  try {
    const records = await api.getMyAttendance(ctx.session.token);
    if (!records.length) return ctx.reply('📭 Hali davomiylik yozuvlari yo\'q.');

    const lines = records.slice(0, 10).map((r, i) => {
      const d = new Date(r.markedAt);
      const time = `${d.toLocaleDateString('uz-UZ')} ${d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}`;
      const icon = r.method === 'qr' ? '📷' : '🔢';
      return `${i + 1}. ${icon} <b>${r.session?.title || 'Dars'}</b>\n    📅 ${time}`;
    });

    await ctx.replyWithHTML(
      `📊 <b>Mening davomiyligim</b> (so'nggi ${lines.length})\n\n` + lines.join('\n\n')
    );
  } catch {
    await ctx.reply('❌ Ma\'lumot olishda xatolik.');
  }
});

// ─── O'qituvchi: Statistika ───────────────────────────────────────────────────
bot.hears('📊 Statistika', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  if (ctx.session.user?.role !== 'teacher') return;
  try {
    const sessions = await api.getMySessions(ctx.session.token);
    if (!sessions.length) return ctx.reply('📭 Hali sessiya yo\'q.');

    const active = sessions.filter(s => s.status === 'active').length;
    const closed = sessions.filter(s => s.status === 'closed').length;
    const lines = sessions.slice(0, 5).map(s =>
      `${s.status === 'active' ? '🟢' : '⚫'} <b>${s.title}</b> — ${s.room || '—'}`
    );

    await ctx.replyWithHTML(
      `📊 <b>Statistika</b>\n\n🟢 Faol: <b>${active}</b>\n⚫ Yopiq: <b>${closed}</b>\n\n` +
      `<b>So'nggi sessiyalar:</b>\n` + lines.join('\n')
    );
  } catch {
    await ctx.reply('❌ Statistikani yuklashda xatolik.');
  }
});

// ─── Inline query: talabalar uchun havola ulashish ────────────────────────────
bot.on('inline_query', async (ctx) => {
  const query = ctx.inlineQuery.query;
  const match = query.match(/^join_(.+)$/);
  if (!match) return ctx.answerInlineQuery([]);

  const sessionId = match[1];
  const ok = await ensureAuth(ctx);
  if (!ok) return ctx.answerInlineQuery([]);

  const url = makeWebAppUrl('/', ctx.session.token, { mode: 'student', sessionId });

  await ctx.answerInlineQuery([{
    type: 'article',
    id: sessionId,
    title: '📱 Davomiylik havolasini ulashish',
    description: 'Talabalar ushbu tugma orqali ro\'yxatdan o\'tadi',
    input_message_content: {
      message_text: `📚 <b>Dars boshlandi!</b>\n\n✅ Davomiylikni belgilash uchun quyidagi tugmani bosing 👇`,
      parse_mode: 'HTML',
    },
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ Davomiylikni belgilash', web_app: { url } },
      ]],
    },
  }], { cache_time: 0 });
});

// ─── Yordam ───────────────────────────────────────────────────────────────────
bot.help((ctx) => ctx.replyWithHTML(
  `ℹ️ <b>Yordam</b>\n\n` +
  `<b>👨‍🏫 O'qituvchilar uchun:</b>\n` +
  `📋 Yangi sessiya — Dars boshlash, QR + OTP yaratish\n` +
  `📊 Statistika — Sessiyalar tarixi\n` +
  `👥 Talabalar — Guruh ro'yxati\n\n` +
  `<b>🎒 Talabalar uchun:</b>\n` +
  `✅ Davomiylikni belgilash — QR yoki OTP\n` +
  `📊 Mening davomiyligim — Tarixim\n\n` +
  `❓ Muammo bo'lsa: @support_username`
));

// ─── Start ────────────────────────────────────────────────────────────────────
bot.launch({ allowedUpdates: ['message', 'callback_query', 'inline_query'] });
console.log('🤖 Bot muvaffaqiyatli ishga tushdi!');
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
