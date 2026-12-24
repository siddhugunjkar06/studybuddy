import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Teacher() {
  const [subjects, setSubjects] = useState([]);
  const [subj, setSubj] = useState('');
  const [tab, setTab] = useState('upload');
  const [docs, setDocs] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState({ chapter: '', title: '', type: 'notes' });
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/subjects').then((s) => { setSubjects(s); if (s[0]) setSubj(s[0]._id); }); }, []);
  const loadDocs = () => subj && api('/documents?subject=' + subj).then(setDocs).catch(() => {});
  useEffect(() => { loadDocs(); setStats(null); if (subj && tab === 'analytics') api('/analytics?subject=' + subj).then(setStats).catch(() => {}); }, [subj, tab]);

  async function upload(e) {
    e.preventDefault();
    if (!file) { setMsg('Choose a file first.'); return; }
    setBusy(true); setMsg('');
    const fd = new FormData();
    fd.append('subject', subj); fd.append('chapter', form.chapter); fd.append('title', form.title || file.name);
    fd.append('type', form.type); fd.append('file', file);
    try {
      const r = await api('/documents', { method: 'POST', form: fd });
      setMsg(`Uploaded. ${r.sections} searchable section(s) created.`);
      setFile(null); e.target.reset(); setForm({ ...form, title: '' }); loadDocs();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  async function remove(id) {
    if (!confirm('Delete this file and its searchable text?')) return;
    await api('/documents/' + id, { method: 'DELETE' });
    loadDocs();
  }

  if (!subjects.length) return <div className="card"><p>No subjects are assigned to you yet. Ask the administrator to assign your subjects.</p></div>;

  return (
    <>
      <div className="row">
        <label>Subject
          <select value={subj} onChange={(e) => setSubj(e.target.value)}>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.department} · Sem {s.semester})</option>)}
          </select>
        </label>
        <div className="tabs">
          <button className={tab === 'upload' ? 'on' : ''} onClick={() => setTab('upload')}>Study material</button>
          <button className={tab === 'analytics' ? 'on' : ''} onClick={() => setTab('analytics')}>Analytics</button>
        </div>
      </div>

      {tab === 'upload' && (
        <>
          <form className="card" onSubmit={upload}>
            <h3>Upload notes or a previous paper</h3>
            <div className="grid">
              <label>Chapter<input value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} placeholder="Chapter 3: Normalization" required /></label>
              <label>Title (optional)<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="DBMS Notes - Unit 3" /></label>
              <label>Type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="notes">Notes</option><option value="paper">Previous paper</option></select></label>
              <label>File (PDF, TXT or MD, up to 15 MB)<input type="file" accept=".pdf,.txt,.md" onChange={(e) => setFile(e.target.files[0])} /></label>
            </div>
            {msg && <p className="msg">{msg}</p>}
            <button className="btn" disabled={busy}>{busy ? 'Processing…' : 'Upload'}</button>
            <p className="muted">Scanned or handwritten PDFs are not supported because they contain no readable text.</p>
          </form>
          <div className="card">
            <h3>Uploaded files</h3>
            {!docs.length ? <p className="muted">Nothing uploaded for this subject yet.</p> : (
              <div className="table-wrap"><table className="tbl"><thead><tr><th>Title</th><th>Chapter</th><th>Type</th><th>Sections</th><th /></tr></thead>
                <tbody>{docs.map((d) => (
                  <tr key={d._id}><td>{d.title}</td><td>{d.chapter}</td><td>{d.type}</td><td>{d.chunkCount}</td>
                    <td><button className="link danger" onClick={() => remove(d._id)}>Delete</button></td></tr>
                ))}</tbody></table></div>
            )}
          </div>
        </>
      )}

      {tab === 'analytics' && (
        <div className="card">
          <h3>What students are asking</h3>
          {!stats ? <p className="muted">Loading…</p> : (
            <>
              <p><b>{stats.totalQuestions}</b> questions asked in this subject.</p>
              <h4>Most asked chapters</h4>
              {!stats.topChapters.length ? <p className="muted">No questions yet.</p> : (
                <div className="table-wrap"><table className="tbl"><tbody>{stats.topChapters.map((c) => <tr key={c.chapter}><td>{c.chapter}</td><td>{c.questions} questions</td></tr>)}</tbody></table></div>
              )}
              <h4>Quiz average by chapter (lowest first)</h4>
              {!stats.quizByChapter.length ? <p className="muted">No quiz attempts yet.</p> : (
                <div className="table-wrap"><table className="tbl"><tbody>{stats.quizByChapter.map((c) => <tr key={c.chapter}><td>{c.chapter}</td><td>{c.average}% average</td><td>{c.attempts} attempts</td></tr>)}</tbody></table></div>
              )}
              <h4>Recent questions</h4>
              {!stats.recentQuestions.length ? <p className="muted">No questions yet.</p> : <ul>{stats.recentQuestions.map((q, i) => <li key={i}>{q.text}</li>)}</ul>}
            </>
          )}
        </div>
      )}
    </>
  );
}
