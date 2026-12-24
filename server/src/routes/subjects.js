const router = require('express').Router();
const mongoose = require('mongoose');
const { Subject, Material, Chunk, User } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { loadSubject } = require('../utils/access');
const ah = require('../utils/ah');
const { DEPARTMENTS, MAX_SEMESTER } = require('../constants');

router.get('/', protect, ah(async (req, res) => {
  const u = req.user;
  let filter = {};
  if (u.role === 'student') filter = { department: u.department, semester: u.semester };
  else if (u.role === 'teacher') filter = { teachers: u._id };
  res.json(await Subject.find(filter).populate('teachers', 'name').sort({ department: 1, semester: 1, name: 1 }));
}));

router.get('/:id/chapters', protect, ah(async (req, res) => {
  const s = await loadSubject(req.params.id, req.user, res);
  if (!s) return;
  const chapters = await Material.distinct('chapter', { subject: s._id });
  res.json(chapters.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
}));

router.post('/', protect, allow('admin'), ah(async (req, res) => {
  const { name, code, department, semester } = req.body || {};
  const sem = Number(semester);
  if (!name || !DEPARTMENTS.includes(department) || !(sem >= 1 && sem <= MAX_SEMESTER))
    return res.status(400).json({ message: 'Enter the subject name, department and semester (1 to 6).' });
  res.status(201).json(await Subject.create({ name: name.trim(), code: (code || '').trim(), department, semester: sem }));
}));

router.put('/:id/teachers', protect, allow('admin'), ah(async (req, res) => {
  const ids = (req.body.teachers || []).filter((x) => mongoose.isValidObjectId(x));
  const valid = await User.find({ _id: { $in: ids }, role: 'teacher', approved: true }).select('_id');
  const s = await Subject.findByIdAndUpdate(req.params.id, { teachers: valid.map((t) => t._id) }, { new: true }).populate('teachers', 'name');
  if (!s) return res.status(404).json({ message: 'Subject not found.' });
  res.json(s);
}));

router.delete('/:id', protect, allow('admin'), ah(async (req, res) => {
  const s = await Subject.findByIdAndDelete(req.params.id);
  if (!s) return res.status(404).json({ message: 'Subject not found.' });
  await Promise.all([Material.deleteMany({ subject: s._id }), Chunk.deleteMany({ subject: s._id })]);
  res.json({ ok: true });
}));

module.exports = router;
