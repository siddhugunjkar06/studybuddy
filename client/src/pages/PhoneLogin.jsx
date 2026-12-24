import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import AuthShell from '../components/AuthShell.jsx';
import OtpInput from '../components/OtpInput.jsx';

export default function PhoneLogin() {
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [dev, setDev] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (code.length === 6) verify(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(e) {
    if (e) e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const r = await api('/auth/phone/send', { method: 'POST', body: { phone: sentTo || phone } });
      setSentTo(r.phone); setDev(r.devCode || ''); setWait(30); setCode('');
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  async function verify() {
    if (busy) return;
    setBusy(true); setMsg('');
    try {
      const r = await api('/auth/phone/verify', { method: 'POST', body: { phone: sentTo, code } });
      if (r.token) { toast('Logged in.'); login(r.token, r.user); nav('/', { replace: true }); } else setMsg(r.message);
    } catch (err) { setMsg(err.message); setCode(''); }
    setBusy(false);
  }

  return (
    <AuthShell title={sentTo ? 'Enter the code' : 'Continue with mobile'} subtitle={sentTo ? `We sent a 6-digit code to ${sentTo}.` : 'We will text you a one-time code. New numbers get a new account.'}
      footer={<><Link to="/login">Use email instead</Link></>}>
      {!sentTo ? (
        <form onSubmit={send} className="stack">
          <label>Mobile number
            <div className="phonebox"><span>+91</span><input inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
          </label>
          {msg && <p className="msg" role="alert">{msg}</p>}
          <button className="btn wide" disabled={busy || phone.replace(/\D/g, '').length < 10}>{busy ? 'Sending…' : 'Send code'}</button>
        </form>
      ) : (
        <>
          <OtpInput value={code} onChange={setCode} disabled={busy} />
          {dev && <p className="devnote">Development mode: no SMS service is set up, so your code is <b>{dev}</b>.</p>}
          {msg && <p className="msg" role="alert">{msg}</p>}
          <button className="btn wide" onClick={verify} disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Verify and continue'}</button>
          <button className="link center-link" onClick={send} disabled={wait > 0 || busy}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button>
          <button className="link center-link" onClick={() => { setSentTo(''); setCode(''); setMsg(''); }}>Change number</button>
        </>
      )}
    </AuthShell>
  );
}
