import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import AuthShell from '../components/AuthShell.jsx';
import OtpInput from '../components/OtpInput.jsx';

export default function VerifyEmail() {
  const { state } = useLocation();
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const email = state && state.email;
  const [code, setCode] = useState('');
  const [dev, setDev] = useState(state && state.devCode);
  const [msg, setMsg] = useState(state && state.notice ? state.notice : '');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(30);

  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (code.length === 6) verify(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!email) return <Navigate to="/signup" replace />;

  async function verify() {
    if (busy) return;
    setBusy(true); setMsg('');
    try {
      const r = await api('/auth/verify-email', { method: 'POST', body: { email, code } });
      if (r.token) { toast('Email verified. Welcome!'); login(r.token, r.user); nav('/', { replace: true }); }
      else { setMsg(r.message); }
    } catch (err) { setMsg(err.message); setCode(''); }
    setBusy(false);
  }
  async function resend() {
    try {
      const r = await api('/auth/resend-email', { method: 'POST', body: { email } });
      setDev(r.devCode); setWait(30); toast('A new code was sent.');
    } catch (err) { setMsg(err.message); }
  }

  return (
    <AuthShell title="Check your email" subtitle={`We sent a 6-digit code to ${email}. It expires in 10 minutes.`}
      footer={<><Link to="/login">Back to log in</Link></>}>
      <OtpInput value={code} onChange={setCode} disabled={busy} />
      {dev && <p className="devnote">Development mode: no email service is set up, so your code is <b>{dev}</b>.</p>}
      {msg && <p className="msg" role="alert">{msg}</p>}
      <button className="btn wide" onClick={verify} disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Verify email'}</button>
      <button className="link center-link" onClick={resend} disabled={wait > 0}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button>
    </AuthShell>
  );
}
