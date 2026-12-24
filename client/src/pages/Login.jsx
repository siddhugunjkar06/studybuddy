import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AuthShell from '../components/AuthShell.jsx';
import GoogleButton from '../components/GoogleButton.jsx';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const pending = sessionStorage.getItem('sb_pending');

  const done = (r) => {
    if (r.token) { login(r.token, r.user); nav(location.state?.from === '/private-chat' ? '/private-chat' : '/', { replace: true }); }
    else setMsg(r.message);
  };

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try { done(await api('/auth/login', { method: 'POST', body: f })); }
    catch (err) {
      if (err.data && err.data.code === 'EMAIL_NOT_VERIFIED') nav('/verify', { state: { email: err.data.email, devCode: err.data.devCode, notice: err.message } });
      else setMsg(err.message);
    }
    setBusy(false);
  }

  async function google(credential) {
    setMsg('');
    try { done(await api('/auth/google', { method: 'POST', body: { credential } })); }
    catch (err) { setMsg(err.message); }
  }

  return (
    <AuthShell title="Welcome back" subtitle={pending ? 'Log in to get your answer. Your question is saved.' : 'Log in to continue to AbhyasSarthi.'}
      footer={<>New to AbhyasSarthi? <Link to="/signup">Sign up</Link></>}>
      <div className="login-methods">
        <GoogleButton onCredential={google} />
        <Link to="/phone" className="phone-login-option"><span className="phone-option-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M10 5h4m-3 14h2" /></svg></span>Continue with phone number</Link>
      </div>
      <div className="auth-divider"><span>or continue with email</span></div>
      <form onSubmit={submit} className="stack">
        <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
        <label>Password<span className="passwordfield"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /><button type="button" className="passwordtoggle" onClick={() => setShowPassword((v) => !v)}>{showPassword ? 'Hide' : 'Show'}</button></span></label>
        {msg && <p className="msg" role="alert">{msg}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      </form>
    </AuthShell>
  );
}
