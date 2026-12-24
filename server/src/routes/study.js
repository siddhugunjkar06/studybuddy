const router = require('express').Router();
const { Chunk, Quiz, QuizAttempt } = require('../models');
const { protect } = require('../middleware/auth');
const { loadSubject } = require('../utils/access');
const { summarize, generateQuiz } = require('../services/ai');
const ah = require('../utils/ah');

const getChunks = (subject, chapter) => Chunk.find({ subject, chapter }).sort({ material: 1, order: 1 }).lean();

router.post('/summary', protect, ah(async (req, res) => {
  const { subject, chapter } = req.body || {};
  const sub = await loadSubject(subject, req.user, res);
  if (!sub) return;
  const chunks = await getChunks(sub._id, chapter);
  if (!chunks.length) return res.status(404).json({ message: 'No material found for this chapter.' });
  res.json({ chapter, summary: await summarize(chapter, chunks) });
}));

router.post('/quiz', protect, ah(async (req, res) => {
  const { subject, chapter } = req.body || {};
  const count = Math.min(10, Math.max(3, Number(req.body.count) || 5));
  const sub = await loadSubject(subject, req.user, res);
  if (!sub) return;
  const chunks = await getChunks(sub._id, chapter);
  if (!chunks.length) return res.status(404).json({ message: 'No material found for this chapter.' });
  const questions = await generateQuiz(chapter, chunks, count);
  if (!questions.length) return res.status(502).json({ message: 'Could not create a quiz from this chapter. Try again.' });
  const quiz = await Quiz.create({ subject: sub._id, chapter, questions, createdBy: req.user._id });
  res.json({ id: quiz._id, chapter, questions });
}));

router.post('/quiz/:id/attempt', protect, ah(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });
  const sub = await loadSubject(quiz.subject, req.user, res);
  if (!sub) return;
  const answers = Array.isArray(req.body.answers) ? req.body.answers.map(Number) : [];
  const score = quiz.questions.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  await QuizAttempt.create({ quiz: quiz._id, user: req.user._id, subject: quiz.subject, chapter: quiz.chapter, answers, score, total: quiz.questions.length });
  res.json({ score, total: quiz.questions.length });
}));

module.exports = router;
