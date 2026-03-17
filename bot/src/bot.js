require('dotenv').config({ path: '../.env' });
const { Telegraf, Markup, session } = require('telegraf');
const api = require('./utils/api.util');

const bot = new Telegraf(process.env.BOT_TOKEN);
const WEBAPP_URL = process.env.WEBAPP_URL;

// ─── Session middleware ───────────────────────────────────────────────────────
bot.use(session({
  defaultSession: () => ({ token: null, user: null, state: null, draft: null })
}));

bot.use(async (ctx, next) => {
  if (!ctx.from) return next();

  try {
    const { id, first_name, last_name, username } = ctx.from;

    const { token, user } = await api.telegramAuth({
      telegramId: String(id),
      firstName:  first_name,
      lastName:   last_name  || '',
      username:   username   || '',
    });

    const superuserIds = (process.env.SUPERUSER_TELEGRAM_IDS || '')
      .split(',')
      .map(sid => sid.trim())
      .filter(Boolean);

    const isSuperuser = superuserIds.includes(String(id));

    // Yangi object — to'g'ridan role ni belgilaymiz
    ctx.session.token = token;
    ctx.session.user  = {
      ...user,
      role: isSuperuser ? 'superuser' : user.role,
    };

    console.log('Final role:', ctx.session.user.role); // debug

  } catch (err) {
    console.error('Auto-auth error:', err.message);

    const superuserIds = (process.env.SUPERUSER_TELEGRAM_IDS || '')
      .split(',')
      .map(sid => sid.trim())
      .filter(Boolean);

    if (superuserIds.includes(String(ctx.from.id))) {
      ctx.session.user = {
        telegramId: String(ctx.from.id),
        firstName:  ctx.from.first_name,
        role:       'superuser',
      };
    }
  }

  return next();
});

// ─── Helpers ─────────────────────────────────────────────────────────────────
function makeWebAppUrl(path, token, extra = {}) {
  const params = new URLSearchParams({ token, ...extra });
  return `${WEBAPP_URL}${path}?${params.toString()}`;
}

async function ensureAuth(ctx) {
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
const superuserMenu = () =>
  Markup.keyboard([
    ['📋 Yangi sessiya', '📊 Statistika'],
    ['👨‍🏫 O\'qituvchilar', '👥 Talabalar'],
    ['ℹ️ Yordam'],
  ]).resize();

const teacherMenu = () =>
  Markup.keyboard([
    ['📋 Yangi sessiya', '📊 Statistika'],
    ['👥 Talabalar',     'ℹ️ Yordam'],
  ]).resize();

const studentMenu = () =>
  Markup.keyboard([
    ['✅ Davomiylikni belgilash'],
    ['📊 Mening davomiyligim', 'ℹ️ Yordam'],
  ]).resize();

function getMenu(role) {
  if (role === 'superuser') return superuserMenu();
  if (role === 'teacher')   return teacherMenu();
  return studentMenu();
}

// ─── /start ──────────────────────────────────────────────────────────────────
bot.start(async (ctx) => {
  // ensureAuth chaqirmaymiz — bot.use allaqachon user ni to'ldirgan
  const { user } = ctx.session;
  if (!user) return ctx.reply('❌ Xatolik, qayta /start yuboring.');

  if (user.role === 'student') {
    return ctx.replyWithHTML(
      `👋 Salom, <b>${ctx.from.first_name}</b>!\n\n` +
      `🎓 <b>Student Attendance</b> ga xush kelibsiz!\n\n` +
      `Siz kim sifatida foydalanasiz?`,
      {
        reply_markup: {
          inline_keyboard: [[
            { text: '🎒 Talaba',        callback_data: 'role:student'  },
            { text: "👨‍🏫 O'qituvchi", callback_data: 'role:teacher' },
          ]],
        },
      }
    );
  }

  const roleLabel =
    user.role === 'superuser' ? '👑 Superuser' : "👨‍🏫 O'qituvchi";

  return ctx.replyWithHTML(
    `👋 Salom, <b>${ctx.from.first_name}</b>!\n\n` +
    `🎓 <b>Student Attendance</b>\n\n` +
    `Sizning rolingiz: <b>${roleLabel}</b>`,
    getMenu(user.role)
  );
});

// ─── /myid ────────────────────────────────────────────────────────────────────
bot.command('myid', (ctx) =>
  ctx.replyWithHTML(
    `🆔 Sizning Telegram ID ingiz:\n<code>${ctx.from.id}</code>\n\n` +
    `Superuser bo'lish uchun .env ga qo'shing:\n` +
    `<code>SUPERUSER_TELEGRAM_IDS=${ctx.from.id}</code>`
  )
);

// ─── /role ────────────────────────────────────────────────────────────────────
bot.command('role', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;
  const { user } = ctx.session;

  if (user.role === 'superuser') {
    return ctx.reply('👑 Superuser roli o\'zgartirilmaydi.');
  }

  const current = user.role === 'teacher' ? '👨‍🏫 o\'qituvchi' : '🎒 talaba';
  return ctx.replyWithHTML(
    `Hozirgi rolingiz: <b>${current}</b>\n\nRolni o'zgartirish:`,
    {
      reply_markup: {
        inline_keyboard: [[
          { text: '🎒 Talaba',        callback_data: 'role:student'  },
          { text: '👨‍🏫 O\'qituvchi', callback_data: 'role:teacher' },
        ]],
      },
    }
  );
});

// ─── /help ────────────────────────────────────────────────────────────────────
bot.help((ctx) => ctx.replyWithHTML(
  `ℹ️ <b>Yordam</b>\n\n` +
  `<b>👑 Superuser:</b>\n` +
  `/addteacher ID Ism — o'qituvchi qo'shish\n` +
  `/teachers — o'qituvchilar ro'yxati\n` +
  `/removeteacher ID — o'qituvchini o'chirish\n\n` +
  `<b>👨‍🏫 O'qituvchilar:</b>\n` +
  `📋 Yangi sessiya — dars boshlash\n` +
  `📊 Statistika — sessiyalar ro'yxati\n\n` +
  `<b>🎒 Talabalar:</b>\n` +
  `✅ Davomiylikni belgilash — QR yoki OTP\n` +
  `📊 Mening davomiyligim — tarixim\n\n` +
  `/role — Rolni o'zgartirish\n` +
  `/myid — Telegram ID ni ko'rish`
));

// ─── Rol tanlash callback: Talaba ─────────────────────────────────────────────
bot.action('role:student', async (ctx) => {
  await ctx.answerCbQuery();
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  try {
    const { user } = await api.setRole(ctx.session.token, 'student');
    ctx.session.user = user;
    ctx.session._roleChosen = true;
    await ctx.editMessageText(
      `✅ Siz <b>talaba</b> sifatida ro'yxatdan o'tdingiz!`,
      { parse_mode: 'HTML' }
    );
    return ctx.reply('Menyuga xush kelibsiz 👇', studentMenu());
  } catch (err) {
    console.error(err);
    return ctx.reply('❌ Xatolik yuz berdi.');
  }
});

// ─── Rol tanlash callback: O'qituvchi ────────────────────────────────────────
bot.action('role:teacher', async (ctx) => {
  await ctx.answerCbQuery();
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  ctx.session.state = 'awaiting_teacher_code';

  await ctx.editMessageText(
    `👨‍🏫 <b>O'qituvchi</b> sifatida ro'yxatdan o'tish\n\n` +
    `Tasdiqlash uchun <b>o'qituvchi kodini</b> kiriting:\n` +
    `<i>(Muassasa administratoridan oling)</i>`,
    { parse_mode: 'HTML' }
  );
  return ctx.reply(
    'Kodni kiriting:',
    Markup.keyboard([['❌ Bekor qilish']]).resize()
  );
});

// ─── Sessiyani yopish callback ────────────────────────────────────────────────
bot.action(/^close:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sessionId = ctx.match[1];
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  try {
    const stats = await api.getSessionStats(ctx.session.token, sessionId);
    await api.closeSession(ctx.session.token, sessionId);
    return ctx.editMessageText(
      `✅ <b>Sessiya yopildi</b>\n\n` +
      `📚 ${stats.session.title}\n` +
      `👥 Qatnashchilar: <b>${stats.count} ta</b>`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    console.error(err);
    return ctx.editMessageText('❌ Sessiyani yopishda xatolik.');
  }
});

// ─── Inline query: talabalar uchun havola ────────────────────────────────────
bot.on('inline_query', async (ctx) => {
  const query = ctx.inlineQuery.query;
  const match = query.match(/^join_(.+)$/);
  if (!match) return ctx.answerInlineQuery([]);

  const sessionId = match[1];
  const ok = await ensureAuth(ctx);
  if (!ok) return ctx.answerInlineQuery([]);

  const url = makeWebAppUrl('/', ctx.session.token, { mode: 'student', sessionId });

  return ctx.answerInlineQuery([{
    type: 'article',
    id: sessionId,
    title: '📱 Davomiylik havolasi',
    description: 'Talabalar uchun havola',
    input_message_content: {
      message_text:
        `📚 <b>Dars boshlandi!</b>\n\n` +
        `✅ Davomiylikni belgilash uchun tugmani bosing 👇`,
      parse_mode: 'HTML',
    },
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ Davomiylikni belgilash', web_app: { url } },
      ]],
    },
  }], { cache_time: 0 });
});

// ─── O'qituvchi: Yangi sessiya ────────────────────────────────────────────────
bot.hears('📋 Yangi sessiya', async (ctx) => {
  if (!ctx.session.user) return ctx.reply('❌ /start yuboring.');

  if (!['teacher', 'superuser'].includes(ctx.session.user?.role)) {
    return ctx.reply('⛔ Bu funksiya faqat o\'qituvchilar uchun.\n\nRolni o\'zgartirish: /role');
  }

  ctx.session.state = 'awaiting_title';
  ctx.session.draft = {};

  return ctx.replyWithHTML(
    '📝 <b>Yangi sessiya yaratish</b>\n\n' +
    'Dars nomini kiriting:\n' +
    '<i>Misol: Algoritm asoslari</i>',
    Markup.keyboard([['❌ Bekor qilish']]).resize()
  );
});

// ─── O'qituvchi: Statistika ───────────────────────────────────────────────────
bot.hears('📊 Statistika', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (!['teacher', 'superuser'].includes(ctx.session.user?.role)) {
    return ctx.reply('⛔ Bu funksiya faqat o\'qituvchilar uchun.\n\nRolni o\'zgartirish: /role');
  }

  try {
    const sessions = await api.getMySessions(ctx.session.token);
    if (!sessions.length) return ctx.reply('📭 Hali sessiya yo\'q.');

    const active = sessions.filter(s => s.status === 'active').length;
    const closed = sessions.filter(s => s.status === 'closed').length;
    const lines = sessions.slice(0, 8).map(s =>
      `${s.status === 'active' ? '🟢' : '⚫'} <b>${s.title}</b>` +
      `${s.room ? ' · ' + s.room : ''}`
    );

    return ctx.replyWithHTML(
      `📊 <b>Statistika</b>\n\n` +
      `🟢 Faol: <b>${active}</b>  ⚫ Yopiq: <b>${closed}</b>\n\n` +
      lines.join('\n')
    );
  } catch (err) {
    console.error(err);
    return ctx.reply('❌ Ma\'lumot olishda xatolik.');
  }
});

// ─── O'qituvchi: Talabalar ────────────────────────────────────────────────────
bot.hears('👥 Talabalar', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (!['teacher', 'superuser'].includes(ctx.session.user?.role)) {
    return ctx.reply('⛔ Bu funksiya faqat o\'qituvchilar uchun.\n\nRolni o\'zgartirish: /role');
  }

  return ctx.reply('Bu funksiya tez orada qo\'shiladi.');
});

// ─── Superuser: O'qituvchilar boshqaruvi ─────────────────────────────────────
bot.hears('👨‍🏫 O\'qituvchilar', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (ctx.session.user?.role !== 'superuser') {
    return ctx.reply('⛔ Faqat superuser uchun.');
  }

  try {
    const teachers = await api.listTeachers(ctx.session.token);
    if (!teachers.length) {
      return ctx.replyWithHTML(
        '📭 Hali o\'qituvchi yo\'q.\n\n' +
        'Qo\'shish uchun:\n' +
        '<code>/addteacher TELEGRAM_ID Ism Familiya</code>'
      );
    }

    const lines = teachers.map((t, i) => {
      const icon = t.role === 'superuser' ? '👑' : '👨‍🏫';
      return (
        `${i + 1}. ${icon} <b>${t.firstName} ${t.lastName || ''}</b>\n` +
        `    🆔 <code>${t.telegramId || '—'}</code>` +
        `${t.username ? '  @' + t.username : ''}\n` +
        `    📋 ID: <code>${t._id}</code>`
      );
    });

    return ctx.replyWithHTML(
      `👨‍🏫 <b>O'qituvchilar</b> (${teachers.length} ta)\n\n` +
      lines.join('\n\n') +
      '\n\n➕ Qo\'shish: <code>/addteacher TELEGRAM_ID Ism</code>\n' +
      '❌ O\'chirish: <code>/removeteacher MongoDB_ID</code>'
    );
  } catch (err) {
    console.error(err);
    return ctx.reply('❌ Ma\'lumot olishda xatolik.');
  }
});

// ─── Talaba: Davomiylikni belgilash ──────────────────────────────────────────
bot.hears('✅ Davomiylikni belgilash', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (!WEBAPP_URL) {
    return ctx.reply('❌ WEBAPP_URL sozlanmagan. .env faylini tekshiring.');
  }

  const url = makeWebAppUrl('/', ctx.session.token, { mode: 'student' });

  return ctx.reply(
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
      const time =
        d.toLocaleDateString('uz-UZ') + ' ' +
        d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
      const icon = r.method === 'qr' ? '📷' : '🔢';
      return `${i + 1}. ${icon} <b>${r.session?.title || 'Dars'}</b>\n    📅 ${time}`;
    });

    return ctx.replyWithHTML(
      `📊 <b>Davomiyligim</b> (so'nggi ${lines.length})\n\n` +
      lines.join('\n\n')
    );
  } catch (err) {
    console.error(err);
    return ctx.reply('❌ Ma\'lumot olishda xatolik.');
  }
});

// ─── Yordam tugmasi ───────────────────────────────────────────────────────────
bot.hears('ℹ️ Yordam', (ctx) => ctx.replyWithHTML(
  `ℹ️ <b>Yordam</b>\n\n` +
  `<b>👑 Superuser:</b>\n` +
  `/addteacher ID Ism — o'qituvchi qo'shish\n` +
  `/teachers — o'qituvchilar ro'yxati\n` +
  `/removeteacher ID — o'qituvchini o'chirish\n\n` +
  `<b>👨‍🏫 O'qituvchilar:</b>\n` +
  `📋 Yangi sessiya — dars boshlash\n` +
  `📊 Statistika — sessiyalar ro'yxati\n\n` +
  `<b>🎒 Talabalar:</b>\n` +
  `✅ Davomiylikni belgilash — QR yoki OTP\n` +
  `📊 Mening davomiyligim — tarixim\n\n` +
  `/role — Rolni o'zgartirish\n` +
  `/myid — Telegram ID ni ko'rish`
));

// ─── Bekor qilish tugmasi ─────────────────────────────────────────────────────
bot.hears('❌ Bekor qilish', async (ctx) => {
  ctx.session.state = null;
  ctx.session.draft = null;
  const role = ctx.session.user?.role;
  console.log('Bekor qilish — role:', role);
  return ctx.reply('Bekor qilindi.', getMenu(role));
});

// ─── /addteacher ──────────────────────────────────────────────────────────────
bot.command('addteacher', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (ctx.session.user?.role !== 'superuser') {
    return ctx.reply('⛔ Faqat superuser uchun.');
  }

  const parts = ctx.message.text.split(' ').slice(1);
  if (parts.length < 2) {
    return ctx.replyWithHTML(
      '📝 <b>Foydalanish:</b>\n' +
      '<code>/addteacher TELEGRAM_ID Ism Familiya</code>\n\n' +
      'Misol:\n' +
      '<code>/addteacher 123456789 Jasur Toshmatov</code>'
    );
  }

  const telegramId = parts[0];
  const firstName  = parts[1];
  const lastName   = parts.slice(2).join(' ') || '';

  try {
    const { user, created } = await api.addTeacher(
      ctx.session.token, { telegramId, firstName, lastName }
    );
    const action = created
      ? '✅ Yangi o\'qituvchi yaratildi'
      : '✅ Mavjud foydalanuvchi o\'qituvchi qilindi';

    return ctx.replyWithHTML(
      `${action}\n\n` +
      `👤 <b>${user.firstName} ${user.lastName || ''}</b>\n` +
      `🆔 Telegram ID: <code>${user.telegramId || '—'}</code>\n` +
      `📋 MongoDB ID: <code>${user._id}</code>\n` +
      `📌 Rol: <b>o'qituvchi</b>`
    );
  } catch (err) {
    const msg = err.response?.data?.message || 'Xatolik yuz berdi';
    return ctx.reply(`❌ ${msg}`);
  }
});

// ─── /teachers ────────────────────────────────────────────────────────────────
bot.command('teachers', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (ctx.session.user?.role !== 'superuser') {
    return ctx.reply('⛔ Faqat superuser uchun.');
  }

  try {
    const teachers = await api.listTeachers(ctx.session.token);
    if (!teachers.length) return ctx.reply('📭 Hali o\'qituvchi yo\'q.');

    const lines = teachers.map((t, i) => {
      const icon = t.role === 'superuser' ? '👑' : '👨‍🏫';
      return (
        `${i + 1}. ${icon} <b>${t.firstName} ${t.lastName || ''}</b>\n` +
        `    🆔 <code>${t.telegramId || '—'}</code>` +
        `${t.username ? '  @' + t.username : ''}\n` +
        `    📋 <code>${t._id}</code>`
      );
    });

    return ctx.replyWithHTML(
      `👨‍🏫 <b>O'qituvchilar ro'yxati</b> (${teachers.length} ta)\n\n` +
      lines.join('\n\n')
    );
  } catch (err) {
    return ctx.reply('❌ Ma\'lumot olishda xatolik.');
  }
});

// ─── /removeteacher ───────────────────────────────────────────────────────────
bot.command('removeteacher', async (ctx) => {
  const ok = await ensureAuth(ctx);
  if (!ok) return;

  if (ctx.session.user?.role !== 'superuser') {
    return ctx.reply('⛔ Faqat superuser uchun.');
  }

  const userId = ctx.message.text.split(' ')[1];
  if (!userId) {
    return ctx.replyWithHTML(
      '📝 <b>Foydalanish:</b>\n' +
      '<code>/removeteacher MongoDB_ID</code>\n\n' +
      'MongoDB_ID ni <code>/teachers</code> dan oling'
    );
  }

  try {
    const { user } = await api.removeTeacher(ctx.session.token, userId);
    return ctx.replyWithHTML(
      `✅ <b>${user.firstName} ${user.lastName || ''}</b> talabaga qaytarildi.`
    );
  } catch (err) {
    const msg = err.response?.data?.message || 'Xatolik yuz berdi';
    return ctx.reply(`❌ ${msg}`);
  }
});

// ─── Matn handler: wizard (OXIRIDA turishi SHART) ─────────────────────────────
bot.on('text', async (ctx) => {
  const { state } = ctx.session;
  if (!state) return;

  const text = ctx.message.text;

  if (text === '❌ Bekor qilish') {
    ctx.session.state = null;
    ctx.session.draft = null;
    return ctx.reply('Bekor qilindi.', getMenu(ctx.session.user?.role));
  }

  



  // ── 1-qadam: dars nomi ──
  if (state === 'awaiting_title') {
    ctx.session.draft = { title: text };
    ctx.session.state = 'awaiting_room';
    return ctx.replyWithHTML(
      `✅ Nom: <b>${text}</b>\n\nXona raqamini kiriting:`,
      Markup.keyboard([["— O'tkazib yuborish —"], ['❌ Bekor qilish']]).resize()
    );
  }

  // ── 2-qadam: xona ──
  if (state === 'awaiting_room') {
    ctx.session.draft.room = text === "— O'tkazib yuborish —" ? '' : text;
    ctx.session.state = 'awaiting_group';
    return ctx.replyWithHTML(
      `✅ Xona: <b>${ctx.session.draft.room || '—'}</b>\n\nGuruh nomini kiriting:`,
      Markup.keyboard([["— O'tkazib yuborish —"], ['❌ Bekor qilish']]).resize()
    );
  }

  // ── 3-qadam: guruh → sessiya yaratish ──
  if (state === 'awaiting_group') {
    ctx.session.draft.group = text === "— O'tkazib yuborish —" ? '' : text;
    ctx.session.state = null;

    const { draft, token } = ctx.session;
    const loadMsg = await ctx.reply('⏳ Sessiya yaratilmoqda...');

    try {
      const sess = await api.createSession(token, draft);
      ctx.session.draft = null;

      await ctx.telegram.deleteMessage(ctx.chat.id, loadMsg.message_id).catch(() => {});

      const manageUrl = makeWebAppUrl(`/session/${sess._id}`, token);

      await ctx.replyWithHTML(
        `🟢 <b>Sessiya boshlandi!</b>\n\n` +
        `📚 <b>${sess.title}</b>\n` +
        `📍 ${sess.room || '—'} · 👥 ${sess.group || '—'}\n\n` +
        `🔑 OTP: <code>${sess.otp}</code>\n` +
        `⏱ Har 30 soniyada avtomatik yangilanadi`,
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

      return ctx.reply('Boshqaruv:', getMenu(ctx.session.user?.role));
    } catch (err) {
      console.error(err);
      ctx.session.state = null;
      ctx.session.draft = null;
      await ctx.telegram.deleteMessage(ctx.chat.id, loadMsg.message_id).catch(() => {});
      return ctx.reply('❌ Sessiya yaratishda xatolik yuz berdi.', getMenu(ctx.session.user?.role));
    }
  }

    // ── O'qituvchi kodi ──
  if (state === 'awaiting_teacher_code') {
    ctx.session.state = null;
    try {
      const { user } = await api.setRole(ctx.session.token, 'teacher', text.trim());
      ctx.session.user = user;
      ctx.session._roleChosen = true;
      return ctx.replyWithHTML(
        `✅ Tabriklaymiz! Siz <b>o'qituvchi</b> sifatida ro'yxatdan o'tdingiz!`,
        teacherMenu()
      );
    } catch (err) {
      const msg = err.response?.data?.message || 'Xatolik yuz berdi';
      return ctx.reply(`❌ ${msg}\n\nQayta urinish: /role`, studentMenu());
    }
  }
});

// ─── Ishga tushirish ──────────────────────────────────────────────────────────
bot.launch({
  allowedUpdates: ['message', 'callback_query', 'inline_query'],
});

console.log('🤖 Bot muvaffaqiyatli ishga tushdi!');
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));