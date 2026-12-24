import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { DEPTS } from './Signup.jsx';

export default function CompleteProfile() {
  const { user, setUser, logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: user.name || '', role: user.role === 'teacher' ? 'teacher' : 'student', department: user.department || 'CO', semester: user.semester || 5 });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const r = await api('/auth/profile', { method: 'PUT', body: f });
      if (r.pending) { logout(); nav('/login', { replace: true }); alert(r.message); return; }
      setUser(r.user); nav('/', { replace: true });
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  return (
    <AuthShell title="One last step" subtitle="Tell us a little about you so we can personalise AbhyasSarthi.">
      <form onSubmit={submit} className="stack">
        <label>Full name<input value={f.name} onChange={set('name')} required /></label>
        <div className="two">
          <label>I am a<select value={f.role} onChange={set('role')}><option value="student">Student</option><option value="teacher">Teacher</option></select></label>
          <label>Department<select value={f.department} onChange={set('department')}>{DEPTS.map(([c, n]) => <option key={c} value={c}>{c} - {n}</option>)}</select></label>
        </div>
        {f.role === 'student' && <label>Semester<select value={f.semester} onChange={set('semester')}>{[1, 2, 3, 4, 5, 6].map((s) => <option key={s} value={s}>{s}</option>)}</select></label>}
        {f.role === 'teacher' && <p className="muted">Teacher accounts need approval from the administrator.</p>}
        {msg && <p className="msg" role="alert">{msg}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
        <button type="button" className="link center-link" onClick={logout}>Log out</button>
      </form>
    </AuthShell>
  );
}
