const router = require('express').Router();
const { User, Subject, Material, Chat, QuizAttempt } = require('../models');
const { protect, allow } = require('../middleware/auth');
const ah = require('../utils/ah');

router.use(protect, allow('admin'));

router.get('/users', ah(async (req, res) => {
  const filter = {};
  if (['student', 'teacher', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  res.json(await User.find(filter).select('-password').sort({ createdAt: -1 }).limit(500));
}));

router.put('/users/:id/approve', ah(async (req, res) => {
  const u = await User.findByIdAndUpdate(req.params.id, { approved: true }, { new: true }).select('-password');
  if (!u) return res.status(404).json({ message: 'User not found.' });
  res.json(u);
}));

router.delete('/users/:id', ah(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete your own account.' });
  await User.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}));

router.get('/stats', ah(async (req, res) => {
  const [students, teachers, pending, subjects, materials, chats, quizAttempts] = await Promise.all([
    User.countDocuments({ role: 'student' }), User.countDocuments({ role: 'teacher', approved: true }),
    User.countDocuments({ role: 'teacher', approved: false }), Subject.countDocuments(), Material.countDocuments(),
    Chat.countDocuments(), QuizAttempt.countDocuments()
  ]);
  res.json({ students, teachers, pending, subjects, materials, chats, quizAttempts });
}));

module.exports = router;
