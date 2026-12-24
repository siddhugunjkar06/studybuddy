const router = require('express').Router();
const mongoose = require('mongoose');
const { Chat, QuizAttempt } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { loadSubject } = require('../utils/access');
const ah = require('../utils/ah');

// Teacher view: what students ask that was answered from this subject's notes, and quiz scores. No student names.
router.get('/', protect, allow('teacher', 'admin'), ah(async (req, res) => {
  const sub = await loadSubject(req.query.subject, req.user, res);
  if (!sub) return;
  const subject = new mongoose.Types.ObjectId(String(sub._id));
  const own = [{ $unwind: '$messages' }, { $match: { 'messages.subject': subject } }];
  const [topChapters, recent, quizByChapter, totals] = await Promise.all([
    Chat.aggregate([...own, { $match: { 'messages.role': 'assistant' } }, { $unwind: '$messages.sources' },
      { $group: { _id: '$messages.sources.chapter', questions: { $sum: 1 } } }, { $sort: { questions: -1 } }, { $limit: 10 }]),
    Chat.aggregate([...own, { $match: { 'messages.role': 'user' } }, { $sort: { 'messages.createdAt': -1 } }, { $limit: 10 },
      { $project: { _id: 0, text: '$messages.text', at: '$messages.createdAt' } }]),
    QuizAttempt.aggregate([{ $match: { subject } },
      { $group: { _id: '$chapter', attempts: { $sum: 1 }, average: { $avg: { $multiply: [{ $divide: ['$score', '$total'] }, 100] } } } },
      { $sort: { average: 1 } }]),
    Chat.aggregate([...own, { $match: { 'messages.role': 'user' } }, { $count: 'questions' }])
  ]);
  res.json({
    totalQuestions: totals[0]?.questions || 0,
    topChapters: topChapters.map((x) => ({ chapter: x._id, questions: x.questions })),
    recentQuestions: recent,
    quizByChapter: quizByChapter.map((x) => ({ chapter: x._id, attempts: x.attempts, average: Math.round(x.average) }))
  });
}));

module.exports = router;
