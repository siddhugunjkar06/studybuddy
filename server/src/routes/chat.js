const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { Chat, Guest } = require('../models');
const { protect } = require('../middleware/auth');
const { answerQuestion } = require('../services/qa');
const { extractText } = require('../services/extract');
const { saveFile } = require('../services/storage');
const ah = require('../utils/ah');

const IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = IMAGE.includes(file.mimetype) || file.mimetype === 'application/pdf' || /\.(txt|md|pdf)$/i.test(file.originalname);
    cb(ok ? null : Object.assign(new Error('Attach an image (JPG, PNG, WEBP, GIF) or a PDF, TXT or MD file.'), { status: 400 }), ok);
  }
});
const limiter = rateLimit({ windowMs: 60 * 1000, max: 30, message: { message: 'Too many questions. Please wait a minute.' } });
const guestLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 30, message: { message: 'Too many searches from this network. Please log in.' } });
const FREE_SEARCHES = () => Math.max(1, Number(process.env.GUEST_FREE_SEARCHES || 1));

// Turns an uploaded file into what the AI needs: image bytes, or extracted text.
async function prepareFile(f) {
  if (IMAGE.includes(f.mimetype)) return { kind: 'image', mime: f.mimetype, base64: f.buffer.toString('base64'), name: f.originalname };
  const text = (await extractText(f)).replace(/\s+/g, ' ').trim().slice(0, 12000);
  if (text.length < 20) throw Object.assign(new Error('No readable text found in this file.'), { status: 422 });
  return { kind: 'doc', text, name: f.originalname };
}
const pubMsg = (m) => ({ id: m._id, text: m.text, via: m.via, fromNotes: m.fromNotes, sources: m.sources, attachments: m.attachments, feedback: m.feedback });
const historyOf = (messages) => messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));

// One free search without logging in (counted per browser).
router.post('/guest', guestLimiter, ah(async (req, res) => {
  const q = String(req.body.question || '').trim();
  const guestId = String(req.body.guestId || '');
  if (!q) return res.status(400).json({ message: 'Type a question.' });
  if (q.length > 600) return res.status(400).json({ message: 'Keep the question under 600 characters.' });
  if (!/^[A-Za-z0-9-]{8,64}$/.test(guestId)) return res.status(400).json({ message: 'Invalid session. Please refresh the page.' });
  const limit = FREE_SEARCHES();
  try {
    await Guest.findOneAndUpdate({ guestId, count: { $lt: limit } }, { $inc: { count: 1 } }, { upsert: true });
  } catch (e) {
    if (e.code === 11000) return res.status(401).json({ code: 'LOGIN_REQUIRED', message: 'Please log in to continue searching.' });
    throw e;
  }
  try {
    const r = await answerQuestion({ question: q });
    res.json({ answer: r.text, via: r.via, fromNotes: r.fromNotes, sources: r.sources });
  } catch (e) {
    await Guest.updateOne({ guestId }, { $inc: { count: -1 } });
    throw e;
  }
}));

// Private chat answers for signed-in users. Requests are answered in memory and never saved as Chat documents or files.
router.post('/private-ask', protect, limiter, upload.single('file'), ah(async (req, res) => {
  const q = String(req.body.question || '').trim();
  if (!q && !req.file) return res.status(400).json({ message: 'Type a question or attach a file.' });
  if (q.length > 600) return res.status(400).json({ message: 'Keep the question under 600 characters.' });

  let history;
  try {
    const parsed = JSON.parse(req.body.history || '[]');
    if (!Array.isArray(parsed)) throw new Error('Invalid conversation history.');
    history = parsed.slice(-8).filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.text === 'string')
      .map((m) => ({ role: m.role, text: m.text.slice(0, 6000) }));
  } catch (e) {
    return res.status(400).json({ message: 'Invalid private chat history.' });
  }

  const file = req.file ? await prepareFile(req.file) : null;
  const result = await answerQuestion({ question: q || 'Explain this attachment simply.', history, file });
  res.json({ assistant: { text: result.text, via: result.via, fromNotes: result.fromNotes, sources: result.sources } });
}));

// Logged-in chat. Accepts one optional attachment (image or document).
router.post('/ask', protect, limiter, upload.single('file'), ah(async (req, res) => {
  const q = String(req.body.question || '').trim();
  if (!q && !req.file) return res.status(400).json({ message: 'Type a question or attach a file.' });
  if (q.length > 600) return res.status(400).json({ message: 'Keep the question under 600 characters.' });
  const question = q || 'Explain this attachment simply.';

  let chat = req.body.chatId && (await Chat.findOne({ _id: req.body.chatId, user: req.user._id }));
  if (!chat) chat = new Chat({ user: req.user._id, title: question.slice(0, 50), messages: [] });

  let file = null, attachment = null;
  if (req.file) {
    file = await prepareFile(req.file);
    attachment = { name: req.file.originalname, url: await saveFile(req.file, 'studybuddy/chat'), mime: req.file.mimetype, kind: file.kind };
  }
  const r = await answerQuestion({ question, history: historyOf(chat.messages), file });
  chat.messages.push({ role: 'user', text: question, subject: r.subject, attachments: attachment ? [attachment] : [], attachText: file && file.text });
  chat.messages.push({ role: 'assistant', text: r.text, via: r.via, fromNotes: r.fromNotes, sources: r.sources, subject: r.subject });
  await chat.save();
  const n = chat.messages.length;
  res.json({ chatId: chat._id, title: chat.title, user: pubMsg(chat.messages[n - 2]), assistant: pubMsg(chat.messages[n - 1]) });
}));

// Re-answer or edit an existing user turn, replacing its assistant response and removing later turns.
router.post('/chats/:id/retry', protect, limiter, ah(async (req, res) => {
  const question = String(req.body.question || '').trim();
  const messageId = String(req.body.messageId || '');
  if (!question) return res.status(400).json({ message: 'Type a question.' });
  if (question.length > 600) return res.status(400).json({ message: 'Keep the question under 600 characters.' });

  const chat = await Chat.findOne({ _id: req.params.id, user: req.user._id });
  if (!chat) return res.status(404).json({ message: 'Chat not found.' });
  const index = chat.messages.findIndex((m) => String(m._id) === messageId);
  const userMsg = chat.messages[index];
  if (index < 0 || !userMsg || userMsg.role !== 'user') return res.status(404).json({ message: 'Message not found.' });
  if ((userMsg.attachments || []).some((a) => a.kind === 'image')) return res.status(400).json({ message: 'Please send the image again to retry this message.' });

  const attachment = (userMsg.attachments || [])[0];
  const file = userMsg.attachText ? { kind: 'doc', text: userMsg.attachText, name: attachment ? attachment.name : 'file' } : null;
  const result = await answerQuestion({ question, history: historyOf(chat.messages.slice(0, index)), file });

  userMsg.text = question;
  userMsg.subject = result.subject;
  chat.messages = chat.messages.slice(0, index + 1);
  chat.messages.push({ role: 'assistant', text: result.text, via: result.via, fromNotes: result.fromNotes, sources: result.sources, subject: result.subject });
  if (index === 0) chat.title = question.slice(0, 50);
  await chat.save();
  res.json({ title: chat.title, user: pubMsg(chat.messages[index]), assistant: pubMsg(chat.messages[chat.messages.length - 1]) });
}));

// Re-answers the last question.
router.post('/regenerate', protect, limiter, ah(async (req, res) => {
  const chat = await Chat.findOne({ _id: req.body.chatId, user: req.user._id });
  const n = chat ? chat.messages.length : 0;
  if (n < 2 || chat.messages[n - 1].role !== 'assistant' || chat.messages[n - 2].role !== 'user') return res.status(400).json({ message: 'Nothing to regenerate.' });
  const userMsg = chat.messages[n - 2];
  if ((userMsg.attachments || []).some((a) => a.kind === 'image')) return res.status(400).json({ message: 'Please send the image again to get a new answer.' });
  const file = userMsg.attachText ? { kind: 'doc', text: userMsg.attachText, name: userMsg.attachments[0] ? userMsg.attachments[0].name : 'file' } : null;
  const r = await answerQuestion({ question: userMsg.text, history: historyOf(chat.messages.slice(0, n - 2)), file });
  chat.messages.pull(chat.messages[n - 1]._id);
  chat.messages.push({ role: 'assistant', text: r.text, via: r.via, fromNotes: r.fromNotes, sources: r.sources, subject: r.subject });
  await chat.save();
  res.json({ assistant: pubMsg(chat.messages[chat.messages.length - 1]) });
}));

router.get('/chats', protect, ah(async (req, res) => {
  res.json(await Chat.find({ user: req.user._id }).select('title updatedAt').sort({ updatedAt: -1 }).limit(100));
}));

router.get('/chats/:id', protect, ah(async (req, res) => {
  const chat = await Chat.findOne({ _id: req.params.id, user: req.user._id });
  if (!chat) return res.status(404).json({ message: 'Chat not found.' });
  res.json({ id: chat._id, title: chat.title, messages: chat.messages.map((m) => ({ role: m.role, ...pubMsg(m) })) });
}));

router.put('/chats/:id', protect, ah(async (req, res) => {
  const title = String(req.body.title || '').trim().slice(0, 80);
  if (!title) return res.status(400).json({ message: 'Enter a title.' });
  const chat = await Chat.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { title }, { new: true }).select('title');
  if (!chat) return res.status(404).json({ message: 'Chat not found.' });
  res.json(chat);
}));

router.put('/chats/:id/messages/:mid/feedback', protect, ah(async (req, res) => {
  const value = ['up', 'down'].includes(req.body.value) ? req.body.value : null;
  const chat = await Chat.findOne({ _id: req.params.id, user: req.user._id });
  const msg = chat && chat.messages.id(req.params.mid);
  if (!msg) return res.status(404).json({ message: 'Message not found.' });
  msg.feedback = value;
  await chat.save();
  res.json({ feedback: value });
}));

router.delete('/chats/:id', protect, ah(async (req, res) => {
  await Chat.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ ok: true });
}));

module.exports = router;
