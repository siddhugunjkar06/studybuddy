import React, { useRef } from 'react';

export default function OtpInput({ value, onChange, disabled }) {
  const refs = useRef([]);
  const set = (i, v) => {
    const d = v.replace(/\D/g, '');
    const nv = (value.slice(0, i) + d).slice(0, 6);
    onChange(nv);
    const next = d ? Math.min(nv.length, 5) : i;
    refs.current[next] && refs.current[next].focus();
  };
  const key = (i, e) => { if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1].focus(); };
  return (
    <div className="otp">
      {Array.from({ length: 6 }, (_, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" maxLength={6} value={value[i] || ''}
          autoComplete={i === 0 ? 'one-time-code' : 'off'} disabled={disabled} aria-label={'Digit ' + (i + 1)}
          onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => key(i, e)} onFocus={(e) => e.target.select()} />
      ))}
    </div>
  );
}
