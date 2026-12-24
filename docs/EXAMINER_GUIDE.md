# AbhyasSarthi — Examiner Guide

## Project at a glance

AbhyasSarthi is an AI-supported study assistant for polytechnic students. Teachers upload subject notes; students ask questions in a chat interface and receive exam-oriented answers with source information when uploaded notes are used. Admins manage subjects, teacher assignments and user approvals.

**Technology:** React 18 + Vite, Node.js + Express, MongoDB + Mongoose, JWT authentication, and optional Gemini, Anthropic or Groq APIs.

## Quick demonstration

1. Start MongoDB and configure `server/.env` using [`server/.env.example`](../server/.env.example). The server requires `JWT_SECRET`; `MONGO_URI` defaults to a local database.
2. From the project root, run `npm run setup`, `npm run seed`, `npm run build`, then `npm start`.
3. Open `http://localhost:5000` and sign in using a demo account from the README.
4. **Teacher demonstration:** sign in as the demo teacher, review the seeded DBMS/JPR content, then explain that uploaded PDF/TXT/MD files are extracted, chunked and indexed. If desired, upload a readable notes file and show the chapter/title metadata.
5. **Student demonstration:** sign out, sign in as the demo student, ask a question such as “What is normalization?” and show the answer and source label. An AI API key enables generated answers; without one, the basic notes-search fallback is used.
6. **Admin demonstration (optional):** sign in as admin and show user approval, subject management and teacher assignment.
7. Run `npm test` to demonstrate the automated server-side tests.

The seed script creates demo users and sample content. Avoid presenting demo credentials as production credentials.

## Main question-answer flow

```text
Teacher uploads notes
        ↓
Express validates role, subject and file
        ↓
Text extraction → overlapping text chunks → MongoDB
        ↓
Student sends question from React chat
        ↓
MongoDB text search retrieves relevant chunks
        ↓
Configured AI provider answers (fallback order), or offline notes search
        ↓
Chat returns answer, provider/fallback label and used note sources
```

Previous question papers are tagged separately. The AI is instructed to treat them as questions rather than answers, and the offline answer fallback excludes paper chunks.

## Code map

| Area | Responsibility | Main files |
|---|---|---|
| Client app and routes | React app entry and role-based page access | [`client/src/main.jsx`](../client/src/main.jsx), [`client/src/App.jsx`](../client/src/App.jsx) |
| Chat UI and API helper | Chat interactions and HTTP requests to `/api` | [`client/src/pages/Chat.jsx`](../client/src/pages/Chat.jsx), [`client/src/api.js`](../client/src/api.js) |
| Server bootstrap | Middleware, API route mounting, static client hosting and startup | [`server/src/server.js`](../server/src/server.js) |
| Authentication and authorization | Login/session endpoints, JWT validation and role checks | [`server/src/routes/auth.js`](../server/src/routes/auth.js), [`server/src/middleware/auth.js`](../server/src/middleware/auth.js) |
| Upload and indexing | File extraction, storage, chunk creation and material management | [`server/src/routes/documents.js`](../server/src/routes/documents.js), [`server/src/services/extract.js`](../server/src/services/extract.js), [`server/src/services/chunk.js`](../server/src/services/chunk.js) |
| Answer generation | Search, prompt/context construction, providers, source parsing and fallback | [`server/src/services/qa.js`](../server/src/services/qa.js), [`server/src/services/ai.js`](../server/src/services/ai.js) |
| Data model | Mongoose schemas and indexes | [`server/src/models.js`](../server/src/models.js) |
| Role-specific operations | Subjects, study tools, analytics and administration | [`server/src/routes/subjects.js`](../server/src/routes/subjects.js), [`server/src/routes/study.js`](../server/src/routes/study.js), [`server/src/routes/analytics.js`](../server/src/routes/analytics.js), [`server/src/routes/admin.js`](../server/src/routes/admin.js) |
| Tests and sample data | Seed records and Node test-runner checks | [`server/src/seed.js`](../server/src/seed.js), [`server/test/basic.test.js`](../server/test/basic.test.js) |

## Important API groups

All API routes are mounted in `server/src/server.js` under these prefixes:

- `/api/auth` — sign-up, email verification, login, Google/phone login, profile and current user.
- `/api/chat` — guest/private/saved chat questions, chat history, retry/regenerate and feedback.
- `/api/documents` — teacher/admin material listing, upload and deletion.
- `/api/subjects` — subject and chapter listing; admin subject and teacher assignment operations.
- `/api/study` — summaries and quizzes.
- `/api/analytics` — teacher/admin analytics.
- `/api/admin` — user list, approval/deletion and dashboard statistics.

Server-side authorization is enforced by the route middleware; client-side route checks are for navigation and user experience, not a security boundary.

## Data concepts

- **User:** identity, password/provider details, role, verification/approval state and student profile.
- **Subject:** department, semester and assigned teachers.
- **Material:** uploaded document metadata, subject, chapter and material type (`notes` or `paper`).
- **Chunk:** searchable text fragment connected to a material and subject; MongoDB text indexes support retrieval.
- **Chat and messages:** saved student conversation and generated answers; private chat requests are not saved as chat history.
- **Quiz / quiz attempt:** study practice content and student results.

## Verification and limitations

- `npm test` covers server utility and answer-pipeline behavior, including chunking, AI fallback/parsing and paper exclusion; it is not a full browser or database integration suite.
- AI output may be incorrect. The source label indicates whether uploaded notes were used; it is not a guarantee of correctness.
- Scanned/handwritten PDFs are not OCR-processed. Search is MongoDB text search, not vector/semantic embeddings.
- AI, Google sign-in, SMTP email, SMS and Cloudinary need their respective external credentials. The app supports development fallbacks for some flows.
- Guest search limits are browser-based and are a soft limit.

For environment setup, credentials and known limitations, see the [project README](../README.md).
