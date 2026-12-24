import React, { useEffect, useRef, useState } from 'react';

// Google Identity Services button. Needs VITE_GOOGLE_CLIENT_ID in client/.env.
export default function GoogleButton({ onCredential, text = 'continue_with' }) {
  const box = useRef(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!clientId) return undefined;
    let dead = false;
    let observer;
    let lastWidth = 0;
    const init = () => {
      if (dead || !window.google || !box.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => cb.current(r.credential) });
      const render = () => {
        if (dead || !box.current) return;
        const width = Math.max(200, Math.min(400, Math.floor(box.current.getBoundingClientRect().width || 320)));
        if (width === lastWidth) return;
        lastWidth = width;
        box.current.replaceChildren();
        window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', text, width });
      };
      render();
      if (window.ResizeObserver) {
        observer = new ResizeObserver(render);
        observer.observe(box.current);
      }
    };
    if (window.google && window.google.accounts) init();
    else {
      let s = document.querySelector('script[data-gsi]');
      if (!s) {
        s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.dataset.gsi = '1';
        document.head.appendChild(s);
      }
      s.addEventListener('load', init);
      s.addEventListener('error', () => setErr('Could not load Google sign-in.'));
    }
    return () => { dead = true; if (observer) observer.disconnect(); };
  }, [clientId, text]);

  if (!clientId) {
    return <button type="button" className="gbtn" disabled title="Add VITE_GOOGLE_CLIENT_ID to client/.env to turn this on">Continue with Google (not set up yet)</button>;
  }
  return <><div ref={box} className="gwrap" />{err && <p className="msg">{err}</p>}</>;
}
