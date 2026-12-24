const mongoose = require('mongoose');
const { Subject } = require('../models');

// Loads a subject and checks that this user may use it. Sends the error itself and returns null on failure.
exports.loadSubject = async (id, user, res) => {
  if (!mongoose.isValidObjectId(id)) { res.status(400).json({ message: 'Choose a subject.' }); return null; }
  const s = await Subject.findById(id);
  if (!s) { res.status(404).json({ message: 'Subject not found.' }); return null; }
  const ok = user.role === 'admin'
    || (user.role === 'student' && s.department === user.department && s.semester === user.semester)
    || (user.role === 'teacher' && s.teachers.some((t) => String(t) === String(user._id)));
  if (!ok) { res.status(403).json({ message: 'You do not have access to this subject.' }); return null; }
  return s;
};
