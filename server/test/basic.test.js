const test = require('node:test');
const assert = require('node:assert');
const { chunkText } = require('../src/services/chunk');
const ai = require('../src/services/ai');
const qa = require('../src/services/qa');

const clearKeys = () => { ['GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'GROQ_API_KEY'].forEach((k) => delete process.env[k]); delete process.env.AI_FALLBACK_ORDER; };
const fakeFetch = (handler) => { const real = global.fetch; global.fetch = async (url, opts) => handler(String(url), opts); return () => { global.fetch = real; }; };

test('chunkText splits long text with overlap', () => {
  const words = Array.from({ length: 1000 }, (_, i) => 'w' + i).join(' ');
  const c = chunkText(words, 400, 50);
  assert.ok(c.length >= 3);
  assert.strictEqual(c[0].split(' ').length, 400);
  assert.ok(c[1].startsWith('w350 '));
  assert.deepStrictEqual(chunkText('', 400, 50), []);
});

test('parseJSON, parseAnswer and cleanQuestions', () => {
  assert.deepStrictEqual(ai.parseJSON('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepStrictEqual(ai.parseJSON('Here: {"a":2} ok'), { a: 2 });
  assert.strictEqual(ai.parseJSON('nope'), null);
  assert.deepStrictEqual(ai.parseAnswer('NOTES_USED: N1, N3\n\nHello'), { ids: ['N1', 'N3'], text: 'Hello' });
  assert.deepStrictEqual(ai.parseAnswer('NOTES_USED: none\n\nHi'), { ids: [], text: 'Hi' });
  assert.deepStrictEqual(ai.parseAnswer('No marker here'), { ids: [], text: 'No marker here' });
  assert.strictEqual(ai.cleanQuestions([{ q: 'ok', options: ['a', 'b'], answer: 1 }, { q: 'bad', options: ['a', 'b'], answer: 9 }, { q: 'x' }]).length, 1);
});

test('normHistory alternates roles, starts with user and ends with assistant', () => {
  const h = ai.normHistory([
    { role: 'assistant', text: 'orphan' }, { role: 'user', text: 'q1' }, { role: 'user', text: 'q1b' },
    { role: 'assistant', text: 'a1' }, { role: 'user', text: 'pending' }
  ]);
  assert.deepStrictEqual(h.map((m) => m.role), ['user', 'assistant']);
  assert.ok(h[0].text.includes('q1') && h[0].text.includes('q1b'));
});

test('summaries and quizzes work with no AI key (offline fallback)', async () => {
  clearKeys();
  const passages = [{ docTitle: 'Notes', chapter: 'Ch 3', text: 'Normalization organises tables to reduce redundancy and avoid anomalies. Third Normal Form removes transitive dependency between non-key columns. Second Normal Form removes partial dependency on a composite key.' }];
  assert.ok((await ai.summarize('Ch 3', passages)).includes('- '));
  const quiz = await ai.generateQuiz('Ch 3', passages, 3);
  assert.ok(quiz.length >= 1);
  quiz.forEach((q) => assert.ok(q.options[q.answer].length > 0));
});

test('AI chain: gemini fails, claude has no key, groq answers', async () => {
  clearKeys();
  assert.deepStrictEqual(Object.keys(await ai.askAI({ system: 's', user: 'u' })), ['none']);
  process.env.GEMINI_API_KEY = 'g'; process.env.GROQ_API_KEY = 'q';
  assert.deepStrictEqual(ai.fallbackOrder(), ['gemini', 'groq']);
  const calls = [];
  const restore = fakeFetch((url) => {
    calls.push(url);
    if (url.includes('googleapis')) return { ok: false, statusText: 'quota', json: async () => ({ error: { message: 'quota' } }) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Groq says hi' } }] }) };
  });
  try {
    const out = await ai.askAI({ system: 's', user: 'u', history: [{ role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }] });
    assert.deepStrictEqual([out.via, out.text], ['groq', 'Groq says hi']);
    assert.ok(calls[0].includes('googleapis') && calls[1].includes('groq'));
  } finally { restore(); clearKeys(); }
});

const NOTES = { docTitle: 'DBMS Notes', chapter: 'Chapter 3: Normalization', type: 'notes', subject: 'sub1', text: 'Normalization organises tables to reduce redundancy. 3NF removes transitive dependency.' };
const PAPER = { docTitle: 'Cloud Paper', chapter: 'Cloud computing', type: 'paper', subject: 'sub2', text: 'CLOUD COMPUTING Q. TWO MARKS QUESTIONS a) Define a hybrid cloud. d) List any two types of cloud risks.' };

test('the "what is cloud" bug: a question paper is never returned as an answer (no AI key)', async () => {
  clearKeys();
  const r = await qa.answerQuestion({ question: 'what is cloud', search: async () => [PAPER] });
  assert.strictEqual(r.via, 'none');
  assert.ok(!r.text.includes('TWO MARKS'));
});

test('with an AI key, the AI judges the notes and sources come from NOTES_USED', async () => {
  clearKeys();
  process.env.GEMINI_API_KEY = 'g';
  let sent;
  const restore = fakeFetch((url, opts) => {
    sent = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'NOTES_USED: N2\n\nCloud computing delivers IT services over the internet.' }] } }] }) };
  });
  try {
    const r = await qa.answerQuestion({ question: 'what is cloud', search: async () => [PAPER, NOTES] });
    assert.strictEqual(r.via, 'gemini');
    assert.ok(r.text.startsWith('Cloud computing delivers'));
    assert.deepStrictEqual(r.sources, [{ docTitle: 'DBMS Notes', chapter: 'Chapter 3: Normalization' }]);
    assert.strictEqual(r.fromNotes, true);
    const prompt = sent.contents[sent.contents.length - 1].parts[0].text;
    assert.ok(prompt.includes('[P1] Previous question paper (questions only, NOT answers)'));
    assert.ok(prompt.includes('[N2] Notes'));
    // the AI says no notes were used -> general knowledge
    global.fetch = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'NOTES_USED: none\n\nA cloud is...' }] } }] }) });
    const g = await qa.answerQuestion({ question: 'what is cloud', search: async () => [PAPER] });
    assert.strictEqual(g.fromNotes, false);
    assert.deepStrictEqual(g.sources, []);
  } finally { restore(); clearKeys(); }
});

test('if every AI fails, basic search still answers from real notes', async () => {
  clearKeys();
  process.env.GROQ_API_KEY = 'q';
  const restore = fakeFetch(() => ({ ok: false, statusText: 'down', json: async () => ({}) }));
  try {
    const r = await qa.answerQuestion({ question: 'what is normalization', search: async () => [PAPER, NOTES] });
    assert.strictEqual(r.via, 'basic');
    assert.ok(r.text.includes('Normalization'));
  } finally { restore(); clearKeys(); }
});

test('short follow-ups are searched with the previous question', () => {
  assert.strictEqual(qa.searchQuery('why?', [{ role: 'user', text: 'what is deadlock' }, { role: 'assistant', text: 'x' }]), 'what is deadlock why?');
  assert.strictEqual(qa.searchQuery('explain normalization in detail', []), 'explain normalization in detail');
});
