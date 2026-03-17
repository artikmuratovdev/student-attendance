const crypto = require('crypto');

/**
 * Telegram WebApp initData ni HMAC-SHA256 bilan tekshirish
 * Docs: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
function verifyTelegramInitData(initData, botToken) {
  if (!initData) return null;

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;

    params.delete('hash');

    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (expectedHash !== hash) return null;

    // auth_date tekshiruvi — 1 soatdan eski bo'lmasin
    const authDate = parseInt(params.get('auth_date'), 10);
    if (Date.now() / 1000 - authDate > 3600) return null;

    const userRaw = params.get('user');
    return userRaw ? JSON.parse(userRaw) : null;
  } catch {
    return null;
  }
}

/**
 * Express middleware — Authorization: TelegramWebApp <initData>
 * yoki Authorization: Bearer <jwt> ni qabul qiladi
 */
const telegramWebAppAuth = (req, res, next) => {
  const auth = req.headers.authorization || '';

  if (auth.startsWith('TelegramWebApp ')) {
    const initData = auth.slice('TelegramWebApp '.length);
    const tgUser = verifyTelegramInitData(initData, process.env.BOT_TOKEN);

    if (!tgUser) {
      return res.status(401).json({ message: 'Telegram initData yaroqsiz' });
    }

    req.telegramUser = tgUser;
    return next();
  }

  // JWT ni keyingi middleware ga o'tkazamiz
  next();
};

module.exports = { telegramWebAppAuth, verifyTelegramInitData };
