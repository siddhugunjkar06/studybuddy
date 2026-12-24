import React, { useState } from 'react';
import { api, tokenStore } from '../api.js';

const DEPTS = [['CO', 'Computer'], ['EE', 'Electrical'], ['AN', 'Animation'], ['ET', 'Electronics & Telecom']];

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'student', department: 'CO', semester: 5 });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const r = await api(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: f });
      if (r.token) { tokenStore.set(r.token); onLogin(r.user); }
      else { setMsg(r.message); setMode('login'); }
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <div className="brand big"><span className="capmark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></span>AbhyasSarthi</div>
        <p className="muted">{mode === 'login' ? 'Log in to ask questions from your teachers\' notes.' : 'Create your account.'}</p>
        {mode === 'register' && (
          <>
            <label>Full name<input value={f.name} onChange={set('name')} required /></label>
            <label>I am a
              <select value={f.role} onChange={set('role')}><option value="student">Student</option><option value="teacher">Teacher</option></select>
            </label>
            <label>Department
              <select value={f.department} onChange={set('department')}>{DEPTS.map(([c, n]) => <option key={c} value={c}>{c} - {n}</option>)}</select>
            </label>
            {f.role === 'student' && (
              <label>Semester
                <select value={f.semester} onChange={set('semester')}>{[1, 2, 3, 4, 5, 6].map((s) => <option key={s} value={s}>{s}</option>)}</select>
              </label>
            )}
          </>
        )}
        <label>Email<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>Password<input type="password" value={f.password} onChange={set('password')} minLength={6} required /></label>
        {msg && <p className="msg" role="alert">{msg}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMsg(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
        </button>
      </form>
    </div>
  );
}
