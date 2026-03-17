const crypto = require('crypto');

const generateOTP = () =>
  String(Math.floor(100000 + Math.random() * 900000));

const generateToken = () =>
  crypto.randomBytes(32).toString('hex');

const generateQRPayload = (otp, token, sessionId) =>
  JSON.stringify({ otp, token, sessionId, ts: Date.now() });

module.exports = { generateOTP, generateToken, generateQRPayload };
