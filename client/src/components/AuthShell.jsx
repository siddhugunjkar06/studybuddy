import React from 'react';
import { Link } from 'react-router-dom';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="authpage">
      <Link to="/" className="brand authbrand" aria-label="AbhyasSarthi home">
        <span className="capmark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></span>
        AbhyasSarthi
      </Link>
      <section className="authside">
        <div className="authcard">
          <div className="authmark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
          {footer && <p className="authfoot">{footer}</p>}
        </div>
      </section>
    </div>
  );
}
