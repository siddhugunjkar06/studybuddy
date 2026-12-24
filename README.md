# AbhyasSarthi: AI Study Assistant for Polytechnic Students

A ChatGPT/Claude-style study assistant. Teachers upload notes and previous papers. Anyone can ask a question with no subject to choose. The first search needs no login; after that the student logs in (email, Google or mobile number).

**Stack:** React (Vite) · Node.js + Express · MongoDB (Mongoose) · JWT + bcrypt · Cloudinary (optional) · AI: Gemini, Claude, Groq.

**Examiner walkthrough:** See [docs/EXAMINER_GUIDE.md](docs/EXAMINER_GUIDE.md) for the role-based demo, request flow, code map, API groups and project limitations.

## 1. How a question is answered (AI judges, notes help)
1. The question is searched across **all** uploaded notes (MongoDB text index) to find related passages.
2. The passages and the question go to the AI (**Gemini, then Claude, then Groq**, only those with a key; if one fails the next is tried). The AI reads the passages, ignores the irrelevant ones, and writes the **correct** answer. It also reports which passages it used.
3. The reply says who answered: "Answered by Gemini using your teachers' notes" (with source chips) or "Answered by Gemini. Not in your notes, so this is general knowledge."
4. **Previous question papers are never used as answers.** They are sent to the AI marked "questions only, NOT answers", and the offline fallback skips them. (This fixes the "what is cloud" problem where a question paper was returned as the answer.)
5. If **no AI key is set or every AI fails**, a basic offline search answers only from real notes ("Basic search" label). If nothing is relevant, the student is told it was not found.

Follow-up questions work: the last few messages are sent to the AI, and short follow-ups like "why?" are searched together with the previous question.

## 2. Features
- **Guest:** one free search with no login (counted per browser, saved on the server). The next question shows a login prompt, and it is answered automatically after login.
- **Chat:** new chat, search chats, rename, **delete** (with confirmation), **copy** an answer, **copy the whole chat**, regenerate the last answer, 👍/👎 feedback, typing animation, dark/light theme, voice input (Chrome), code blocks, mobile layout.
- **Attach photos and files:** images (JPG/PNG/WEBP/GIF) are read by the AI (vision); PDF/TXT/MD text is read too. Files are stored on **Cloudinary** when `CLOUDINARY_URL` is set, otherwise in `server/uploads/`. Logged-in users only. Paste or drag a picture into the chat.
- **Login:** separate Login and Sign up pages; **email + password with a 6-digit email verification code**, **Google**, **mobile number with SMS code**. New Google/mobile users complete a short profile (role, department, semester).
- **Teacher:** upload notes/papers per subject and chapter, see analytics. **Admin:** subjects, assign teachers, approve users.

## 3. Setup
Needs Node.js 18+ and MongoDB (local or free Atlas).
```bash
npm run setup
cp server/.env.example server/.env   # Windows: copy server\.env.example server\.env
cp client/.env.example client/.env
npm run seed                         # demo users + sample notes
npm run build && npm start           # open http://localhost:5000
```
Replace the sample `JWT_SECRET` in `server/.env` with a long random value. Keep real credentials in local `.env` files only; do not commit them. Add an AI provider key to enable generated answers; without one, the app uses its basic notes-search fallback.
Development: `npm run dev:server` and `npm run dev:client` (http://localhost:5173).

Set at least `JWT_SECRET` and `MONGO_URI` in `server/.env`. Everything else is optional.

| Demo login | Email | Password |
|---|---|---|
| Admin | admin@abhyassarthi.local | Admin@123 |
| Teacher | teacher@abhyassarthi.local | Teacher@123 |
| Student | student@abhyassarthi.local | Student@123 |

If you used an older version, run `npm run seed` again so the demo users are marked as verified.

## 4. Turn on the features (server/.env)
**AI answers (important):** add any of `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY` (free keys work). Order: `AI_FALLBACK_ORDER=gemini,anthropic,groq`. Without a key the app still runs with the basic offline search, but answers are less correct. Model names can be changed in `.env` if a provider retires one (`GROQ_VISION_MODEL` is used for photos on Groq).

**Cloudinary:** `CLOUDINARY_URL=cloudinary://KEY:SECRET@CLOUD_NAME`.

**Email verification:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (Gmail with an app password, Brevo, Resend SMTP, and others work). *In development, with no SMTP, the code is printed in the server console and shown on the verify screen, so you can test.* When `NODE_ENV=production` the code is never shown on screen.

**Mobile login:** `SMS_PROVIDER=fast2sms` + `FAST2SMS_API_KEY`, or `SMS_PROVIDER=twilio` + `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`. Default `console` prints the code (development only).

**Google login:** create an OAuth "Web application" client in Google Cloud Console, add `http://localhost:5173` and `http://localhost:5000` as Authorized JavaScript origins, then put the client ID in `GOOGLE_CLIENT_ID` (server/.env) **and** `VITE_GOOGLE_CLIENT_ID` (client/.env), and rebuild the client.

**Guest searches:** `GUEST_FREE_SEARCHES=1` (default).

## 5. Project structure
```
server/src/
  server.js            Express, security headers (CSP allows Google sign-in), serves the built client
  models.js            User, Otp, Guest, Subject, Material, Chunk, Chat, Quiz, QuizAttempt
  routes/              auth, chat, subjects, documents, study, analytics, admin
  services/            ai.js (providers + fallback), qa.js (answer pipeline), otp.js, mail.js, sms.js,
                       storage.js (Cloudinary/local), chunk.js, extract.js
client/src/
  App.jsx, auth.jsx, toast.jsx, api.js, Rich.jsx, styles.css
  pages/               Login, Signup, VerifyEmail, PhoneLogin, CompleteProfile, Chat, Teacher, Admin
  components/          AuthShell, OtpInput, GoogleButton
```

## 6. Security notes
Passwords and one-time codes are hashed; codes expire in 10 minutes, allow 5 tries and a new code only every 30 seconds; routes need a JWT and the right role; uploads are limited by type and size (8 MB chat, 15 MB teacher); questions are rate limited. The guest limit is per browser and can be reset by clearing browser data, so it is a soft limit.

## 7. Known limits (mention in your report)
- Scanned or handwritten PDFs have no text and are rejected (OCR is future scope). Photos are read by the AI instead.
- Search uses MongoDB text search, not vector embeddings (future scope).
- AI answers can be wrong and are labelled as general knowledge when they are not from the notes.
- Free AI plans have limits that can change.
- `npm test` runs unit tests for chunking, the AI fallback chain, answer parsing and the "question paper is not an answer" case.
