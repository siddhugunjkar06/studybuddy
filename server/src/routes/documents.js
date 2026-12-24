const router = require('express').Router();
const multer = require('multer');
const { Material, Chunk } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { loadSubject } = require('../utils/access');
const { extractText } = require('../services/extract');
const { saveFile } = require('../services/storage');
const { chunkText } = require('../services/chunk');
const ah = require('../utils/ah');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

router.get('/', protect, allow('teacher', 'admin'), ah(async (req, res) => {
  const s = await loadSubject(req.query.subject, req.user, res);
  if (!s) return;
  res.json(await Material.find({ subject: s._id }).sort({ createdAt: -1 }).populate('uploadedBy', 'name'));
}));

router.post('/', protect, allow('teacher', 'admin'), upload.single('file'), ah(async (req, res) => {
  const s = await loadSubject(req.body.subject, req.user, res);
  if (!s) return;
  if (!req.file) return res.status(400).json({ message: 'Choose a PDF, TXT or MD file.' });
  const chapter = (req.body.chapter || '').trim();
  if (!chapter) return res.status(400).json({ message: 'Enter the chapter name, for example "Chapter 3: Normalization".' });
  const title = (req.body.title || req.file.originalname).trim();
  const text = (await extractText(req.file)).replace(/\s+/g, ' ').trim();
  if (text.length < 50) return res.status(422).json({ message: 'No readable text found. Scanned or handwritten files are not supported.' });
  const fileUrl = await saveFile(req.file);
  const type = req.body.type === 'paper' ? 'paper' : 'notes';
  const material = await Material.create({ title, subject: s._id, chapter, type, fileUrl, uploadedBy: req.user._id });
  const parts = chunkText(text);
  await Chunk.insertMany(parts.map((t, i) => ({ material: material._id, subject: s._id, type, chapter, docTitle: title, text: t, order: i })));
  material.chunkCount = parts.length;
  await material.save();
  res.status(201).json({ material, sections: parts.length });
}));

router.delete('/:id', protect, allow('teacher', 'admin'), ah(async (req, res) => {
  const m = await Material.findById(req.params.id);
  if (!m) return res.status(404).json({ message: 'File not found.' });
  const s = await loadSubject(m.subject, req.user, res);
  if (!s) return;
  await Promise.all([m.deleteOne(), Chunk.deleteMany({ material: m._id })]);
  res.json({ ok: true });
}));

module.exports = router;
