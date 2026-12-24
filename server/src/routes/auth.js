const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { OAuth2Client } = require('google-auth-library');
const { User } = require('../models');
const { protect } = require('../middleware/auth');
const ah = require('../utils/ah');
const otp = require('../services/otp');
const { sendMail } = require('../services/mail');
const { sendSms } = require('../services/sms');
const { DEPARTMENTS, MAX_SEMESTER } = require('../constants');

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role, department: u.department, semester: u.semester, profileComplete: u.profileComplete, avatar: u.avatar });
const bad = (res, message, code = 400, extra = {}) => res.status(code).json({ message, ...extra });
const PENDING = 'Verified. An administrator must approve your teacher account before you can log in.';
const sendLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 12, message: { message: 'Too many code requests. Try again later.' } });
// In development (no SMTP / SMS provider) the code is also returned so the demo works. Never in production.
const devCode = (r, code) => (process.env.NODE_ENV !== 'production' && r && r.dev ? { devCode: code } : {});

const emailOf = (v) => String(v || '').trim().toLowerCase();
function normPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (/^\d{10}$/.test(d)) d = '+91' + d;
  else if (/^91\d{10}$/.test(d)) d = '+' + d;
  return /^\+\d{10,14}$/.test(d) ? d : null;
}
function session(res, user, status = 200) {
  if (!user.approved) return res.status(200).json({ message: PENDING, pending: true });
  return res.status(status).json({ token: sign(user), user: pub(user) });
}
async function sendEmailCode(email) {
  const code = await otp.issue('email:' + email, 'verify');
  const r = await sendMail({ to: email, subject: 'Your AbhyasSarthi verification code', text: `Your AbhyasSarthi verification code is ${code}. It expires in 10 minutes. If you did not sign up, ignore this email.` });
  return devCode(r, code);
}
function checkProfile(body, needSemester = true) {
  const { name, role, department, semester } = body || {};
  if (!String(name || '').trim()) return 'Enter your name.';
  if (!['student', 'teacher'].includes(role)) return 'Choose student or teacher.';
  if (!DEPARTMENTS.includes(department)) return 'Choose your department.';
  const sem = Number(semester);
  if (needSemester && role === 'student' && !(sem >= 1 && sem <= MAX_SEMESTER)) return 'Choose your semester (1 to 6).';
  return null;
}

// ---- email + password sign up with email verification ----
router.post('/signup', sendLimiter, ah(async (req, res) => {
  const email = emailOf(req.body.email);
  const { name, password, role, department, semester } = req.body || {};
  if (!/^\S+@\S+\.\S+$/.test(email)) return bad(res, 'Enter a valid email address.');
  if (String(password || '').length < 6) return bad(res, 'Password must have at least 6 characters.');
  const problem = checkProfile(req.body);
  if (problem) return bad(res, problem);
  let user = await User.findOne({ email });
  if (user && user.emailVerified) return bad(res, 'This email is already registered. Please log in.', 409);
  const data = {
    name: String(name).trim(), email, password: await bcrypt.hash(String(password), 10), role, department,
    semester: role === 'student' ? Number(semester) : 0, approved: role === 'student', profileComplete: true
  };
  if (user) Object.assign(user, data), await user.save();
  else user = await User.create({ ...data, emailVerified: false });
  res.status(201).json({ needsVerification: true, email, ...(await sendEmailCode(email)) });
}));

router.post('/verify-email', ah(async (req, res) => {
  const email = emailOf(req.body.email);
  if (!(await otp.check('email:' + email, 'verify', req.body.code))) return bad(res, 'Wrong or expired code.');
  const user = await User.findOneAndUpdate({ email }, { emailVerified: true }, { new: true });
  if (!user) return bad(res, 'Account not found.', 404);
  session(res, user);
}));

router.post('/resend-email', sendLimiter, ah(async (req, res) => {
  const email = emailOf(req.body.email);
  const user = await User.findOne({ email });
  const extra = user && !user.emailVerified ? await sendEmailCode(email) : {};
  res.json({ message: 'If this email needs verification, a new code has been sent.', ...extra });
}));

router.post('/login', ah(async (req, res) => {
  const email = emailOf(req.body.email);
  const user = email && (await User.findOne({ email }));
  if (!user || !user.password || !(await bcrypt.compare(String(req.body.password || ''), user.password))) {
    if (user && !user.password) return bad(res, 'This account uses Google or phone login.', 401);
    return bad(res, 'Wrong email or password.', 401);
  }
  if (!user.emailVerified) {
    const extra = await sendEmailCode(email).catch(() => ({}));
    return bad(res, 'Please verify your email. We sent you a new code.', 403, { code: 'EMAIL_NOT_VERIFIED', email, ...extra });
  }
  if (!user.approved) return bad(res, 'Your account is waiting for admin approval.', 403);
  session(res, user);
}));

// ---- Google login (Google Identity Services ID token) ----
router.post('/google', ah(async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return bad(res, 'Google login is not set up on this server.', 503);
  let payload;
  try {
    const ticket = await new OAuth2Client(clientId).verifyIdToken({ idToken: String(req.body.credential || ''), audience: clientId });
    payload = ticket.getPayload();
  } catch (e) { return bad(res, 'Google sign-in failed. Please try again.', 401); }
  if (!payload.email || !payload.email_verified) return bad(res, 'Your Google email is not verified.', 401);
  const email = emailOf(payload.email);
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });
  if (user) {
    if (!user.googleId) user.googleId = payload.sub;
    user.emailVerified = true;
    if (!user.avatar) user.avatar = payload.picture;
    await user.save();
  } else {
    user = await User.create({ name: payload.name || '', email, googleId: payload.sub, avatar: payload.picture, role: 'student', approved: true, emailVerified: true, profileComplete: false });
  }
  session(res, user);
}));

// ---- phone login with SMS code ----
router.post('/phone/send', sendLimiter, ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) return bad(res, 'Enter a valid mobile number (10 digits for India, or with country code).');
  const code = await otp.issue('phone:' + phone, 'login');
  const r = await sendSms(phone, code);
  res.json({ phone, ...devCode(r, code) });
}));

router.post('/phone/verify', ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone || !(await otp.check('phone:' + phone, 'login', req.body.code))) return bad(res, 'Wrong or expired code.');
  let user = await User.findOne({ phone });
  if (!user) user = await User.create({ phone, phoneVerified: true, role: 'student', approved: true, profileComplete: false });
  else if (!user.phoneVerified) { user.phoneVerified = true; await user.save(); }
  session(res, user);
}));

// ---- profile (first-time setup for Google / phone users) ----
router.put('/profile', protect, ah(async (req, res) => {
  const u = req.user;
  const body = { ...req.body, role: u.profileComplete ? u.role : req.body.role };
  if (u.role === 'admin') return bad(res, 'Admin profile cannot be changed here.');
  const problem = checkProfile(body);
  if (problem) return bad(res, problem);
  const wasComplete = u.profileComplete;
  u.name = String(body.name).trim();
  u.department = body.department;
  u.semester = body.role === 'student' ? Number(body.semester) : 0;
  if (!wasComplete) { u.role = body.role; u.approved = body.role === 'student'; }
  u.profileComplete = true;
  await u.save();
  if (!u.approved) return res.json({ message: 'Profile saved. An administrator must approve your teacher account before you can use it.', pending: true });
  res.json({ user: pub(u) });
}));

router.get('/me', protect, (req, res) => res.json({ user: pub(req.user) }));

module.exports = router;
