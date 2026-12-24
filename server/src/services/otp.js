const crypto = require('crypto');
const { Otp } = require('../models');

const hash = (key, code) => crypto.createHash('sha256').update(`${key}:${code}:${process.env.JWT_SECRET}`).digest('hex');

// Creates a 6-digit code for `key` (like "email:a@b.com"). Only one new code every 30 seconds.
exports.issue = async (key, purpose) => {
  const prev = await Otp.findOne({ key, purpose });
  if (prev && Date.now() - prev.lastSentAt.getTime() < 30000) {
    const e = new Error('Please wait 30 seconds before asking for a new code.');
    e.status = 429;
    throw e;
  }
  const code = String(crypto.randomInt(100000, 1000000));
  await Otp.findOneAndUpdate({ key, purpose },
    { codeHash: hash(key, code), expiresAt: new Date(Date.now() + 10 * 60 * 1000), attempts: 0, lastSentAt: new Date() }, { upsert: true });
  return code;
};

// True only for the right, unexpired code. At most 5 tries per code. A used code is deleted.
exports.check = async (key, purpose, code) => {
  const o = await Otp.findOne({ key, purpose });
  if (!o || o.expiresAt < new Date()) return false;
  if (o.attempts >= 5) { await o.deleteOne(); return false; }
  o.attempts += 1;
  await o.save();
  const ok = crypto.timingSafeEqual(Buffer.from(o.codeHash), Buffer.from(hash(key, String(code || '').trim())));
  if (ok) await o.deleteOne();
  return ok;
};
