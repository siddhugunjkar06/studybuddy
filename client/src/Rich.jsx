import React, { useState } from 'react';

// Safe renderer: paragraphs, headings, "- " bullets, **bold**, `code` and ``` code blocks. No raw HTML is inserted.
function inline(s) {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) return <b key={i}>{p.slice(2, -2)}</b>;
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) return <code key={i} className="ic">{p.slice(1, -1)}</code>;
    return p;
  });
}

function Code({ text }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch (e) { /* ignore */ }
  };
  return (
    <div className="codeblock">
      <button type="button" className="codecopy" onClick={copy}>{done ? 'Copied' : 'Copy'}</button>
      <pre><code>{text}</code></pre>
    </div>
  );
}

export default function Rich({ text, cursor }) {
  const out = [];
  let list = null, code = null;
  String(text || '').split('\n').forEach((ln) => {
    if (/^\s*```/.test(ln)) {
      if (code) { out.push({ code: code.join('\n') }); code = null; } else { code = []; list = null; }
      return;
    }
    if (code) { code.push(ln); return; }
    const b = ln.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    const h = ln.match(/^\s{0,3}#{1,4}\s+(.*)$/);
    if (b) { if (!list) { list = []; out.push({ ul: list }); } list.push(b[1]); }
    else { list = null; if (h) out.push({ h: h[1] }); else if (ln.trim()) out.push({ p: ln }); }
  });
  if (code) out.push({ code: code.join('\n') });
  return (
    <div className="rich">
      {out.map((o, i) => {
        if (o.code !== undefined) return <Code key={i} text={o.code} />;
        if (o.ul) return <ul key={i}>{o.ul.map((x, j) => <li key={j}>{inline(x)}</li>)}</ul>;
        if (o.h) return <h4 key={i}>{inline(o.h)}</h4>;
        return <p key={i}>{inline(o.p)}</p>;
      })}
      {cursor && <span className="caret" />}
    </div>
  );
}
