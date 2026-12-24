const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const id = { type: Schema.Types.ObjectId };

const User = model('User', new Schema({
  name: { type: String, trim: true, default: '' },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  phone: { type: String, unique: true, sparse: true, trim: true },
  googleId: { type: String, unique: true, sparse: true },
  password: String,
  role: { type: String, enum: ['student', 'teacher', 'admin'], default: 'student' },
  department: { type: String, default: '' },
  semester: { type: Number, default: 0 },
  approved: { type: Boolean, default: true },
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  profileComplete: { type: Boolean, default: false },
  avatar: String
}, { timestamps: true }));

// One-time codes for email verification and phone login. Expire automatically.
const otpSchema = new Schema({
  key: { type: String, required: true },
  purpose: { type: String, required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true }
});
otpSchema.index({ key: 1, purpose: 1 }, { unique: true });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const Otp = model('Otp', otpSchema);

// Counts free searches for people who are not logged in.
const guestSchema = new Schema({
  guestId: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }
});
const Guest = model('Guest', guestSchema);

const Subject = model('Subject', new Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, trim: true, default: '' },
  department: { type: String, required: true },
  semester: { type: Number, required: true, min: 1, max: 6 },
  teachers: [{ ...id, ref: 'User' }]
}, { timestamps: true }));

const Material = model('Material', new Schema({
  title: { type: String, required: true, trim: true },
  subject: { ...id, ref: 'Subject', required: true, index: true },
  chapter: { type: String, required: true, trim: true },
  type: { type: String, enum: ['notes', 'paper'], default: 'notes' },
  fileUrl: String,
  chunkCount: { type: Number, default: 0 },
  uploadedBy: { ...id, ref: 'User' }
}, { timestamps: true }));

const chunkSchema = new Schema({
  material: { ...id, ref: 'Material', required: true, index: true },
  subject: { ...id, ref: 'Subject', required: true, index: true },
  type: { type: String, enum: ['notes', 'paper'], default: 'notes' },
  chapter: String,
  docTitle: String,
  text: { type: String, required: true },
  order: Number
});
chunkSchema.index({ text: 'text' });
const Chunk = model('Chunk', chunkSchema);

const Chat = model('Chat', new Schema({
  user: { ...id, ref: 'User', required: true, index: true },
  title: String,
  messages: [{
    role: { type: String, enum: ['user', 'assistant'] },
    text: String,
    via: String,
    fromNotes: Boolean,
    feedback: { type: String, enum: ['up', 'down', null], default: null },
    subject: { ...id, ref: 'Subject' },
    sources: [{ _id: false, docTitle: String, chapter: String }],
    attachments: [{ _id: false, name: String, url: String, mime: String, kind: String }],
    attachText: String,
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true }));

const Quiz = model('Quiz', new Schema({
  subject: { ...id, ref: 'Subject', required: true, index: true },
  chapter: String,
  questions: [{ _id: false, q: String, options: [String], answer: Number, explanation: String }],
  createdBy: { ...id, ref: 'User' }
}, { timestamps: true }));

const QuizAttempt = model('QuizAttempt', new Schema({
  quiz: { ...id, ref: 'Quiz', required: true },
  user: { ...id, ref: 'User', required: true },
  subject: { ...id, ref: 'Subject', required: true, index: true },
  chapter: String,
  answers: [Number],
  score: Number,
  total: Number
}, { timestamps: true }));

module.exports = { User, Otp, Guest, Subject, Material, Chunk, Chat, Quiz, QuizAttempt };
