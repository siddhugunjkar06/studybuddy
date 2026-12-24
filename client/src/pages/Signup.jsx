import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AuthShell from '../components/AuthShell.jsx';

export const DEPTS = [['CO', 'Computer'], ['EE', 'Electrical'], ['AN', 'Animation'], ['ET', 'Electronics & Telecom']];

export default function Signup() {
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'student', department: 'CO', semester: 5 });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const r = await api('/auth/signup', { method: 'POST', body: f });
      nav('/verify', { state: { email: r.email, devCode: r.devCode } });
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  return (
    <AuthShell title="Create your account" subtitle="Get started with AbhyasSarthi."
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <form onSubmit={submit} className="stack">
        <label>Full name<input placeholder="Enter your full name" value={f.name} onChange={set('name')} autoComplete="name" required /></label>
        <label>Email address<input type="email" placeholder="you@example.com" autoComplete="email" value={f.email} onChange={set('email')} required /></label>
        <label>Password<span className="passwordfield"><input type={showPassword ? 'text' : 'password'} placeholder="Create a password" autoComplete="new-password" minLength={6} value={f.password} onChange={set('password')} required /><button type="button" className="passwordtoggle" onClick={() => setShowPassword((v) => !v)}>{showPassword ? 'Hide' : 'Show'}</button></span></label>
        {msg && <p className="msg" role="alert">{msg}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Please wait…' : 'Create account'}</button>
      </form>
    </AuthShell>
  );
}
