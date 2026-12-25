import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { Link, useNavigate } from 'react-router-dom';
import { api, guestId } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import Rich from '../Rich.jsx';

const AI_NAME = { gemini: 'Gemini', anthropic: 'Claude', groq: 'Groq' };
const IDEAS = [
  { icon: 'edit', title: 'Polish my writing', detail: 'Make a draft clearer', prompt: 'Help me polish a piece of writing.' },
  { icon: 'bulb', title: 'Brainstorm ideas', detail: 'Find a fresh angle', prompt: 'Help me brainstorm some fresh ideas.' },
  { icon: 'book', title: 'Learn something', detail: 'Break down a topic', prompt: 'Explain a topic I want to learn in a simple way.' },
];
const MAX_FILE = 8 * 1024 * 1024;

function Icon({ name, size = 16, strokeWidth = 1.8, className = '' }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></>,
    message: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-3.6-.8L4 20l1.2-3.5A7.1 7.1 0 0 1 4 12c0-4.2 3.6-7.5 8-7.5s8 2.8 8 7Z" /></>,
    edit: <><path d="m14.5 5.5 4 4M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" /></>,
    bulb: <><path d="M9 18h6m-5 3h4m-2-19a7 7 0 0 0-4.2 12.6c.8.6 1.2 1.4 1.2 2.4h6c0-1 .4-1.8 1.2-2.4A7 7 0 0 0 12 2Z" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" /><path d="M4 17a2.5 2.5 0 0 1 2.5-2.5H20M9 6h6" /></>,
    arrowUp: <><path d="M12 19V5m-7 7 7-7 7 7" /></>,
    stop: <><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" /></>,
    arrowUpRight: <><path d="M7 17 17 7M7 7h10v10" /></>,
    chevronDown: <><path d="m7 10 5 5 5-5" /></>,
    chevronLeft: <><path d="m14 5-7 7 7 7" /></>,
    mic: <><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V22m-4 0h8" /></>,
    paperclip: <><path d="m8 12.5 7.1-7.1a3.2 3.2 0 0 1 4.5 4.5l-9.2 9.2a5 5 0 0 1-7.1-7.1l9.2-9.2" /></>,
    sliders: <><path d="M4 7h9m4 0h3M4 17h3m4 0h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
    trash: <><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></>,
    file: <><path d="M6 2.5h8l5 5V21H6a2 2 0 0 1-2-2V4.5a2 2 0 0 1 2-2Z" /><path d="M14 2.5v5h5M8 13h8m-8 4h8" /></>,
    x: <><path d="m6 6 12 12M18 6 6 18" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.7 1.2c-.8 1.1-2.3 1.4-2.3 3M12 17h.01" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    thumbsUp: <><path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3Zm0 0 5-8c2 0 3 1 3 3l-1 5h5a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 2H7" /></>,
    thumbsDown: <><path d="M7 14V3H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3Zm0 0 5 8c2 0 3-1 3-3l-1-5h5a2 2 0 0 0 2-2l-2-7a2 2 0 0 0-2-2H7" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.5-3" /></>,
    helpSmall: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 4.7 1c-.8 1-2.2 1.3-2.2 2.8M12 16.5h.01" /></>,
  };
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>{paths[name] || paths.help}</svg>;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const t = document.createElement('textarea');
    t.value = text; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  }
}

function Typed({ text, animate }) {
  const [n, setN] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(text.length); return undefined; }
    let i = 0, raf;
    const step = Math.max(2, Math.ceil(text.length / 150));
    const tick = () => { i = Math.min(text.length, i + step); setN(i); if (i < text.length) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, animate]);
  return <Rich text={n >= text.length ? text : text.slice(0, n)} cursor={n < text.length} />;
}

function Origin({ m }) {
  if (m.via === 'basic') return <div className="tag ai">Basic search (AI is not available). This may be incomplete.</div>;
  const ai = AI_NAME[m.via];
  if (!ai) return null;
  if (m.fromNotes) {
    return (
      <>
        <div className="tag notes">Answered by {ai} using your teachers' notes</div>
        {m.sources && m.sources.length > 0 && <div className="src">{m.sources.map((s, i) => <span key={i}>{s.docTitle} · {s.chapter}</span>)}</div>}
      </>
    );
  }
  return <div className="tag ai">Answered by {ai}. Not in your notes, so this is general knowledge. Please verify important points.</div>;
}

function Attachments({ list }) {
  if (!list || !list.length) return null;
  return (
    <div className="atts">
      {list.map((a, i) => a.kind === 'image' && a.url
        ? <a key={i} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.name} /></a>
        : <span key={i} className="filechip"><Icon name="file" size={15} />{a.name}</span>)}
    </div>
  );
}

export default function Chat({ privateOnly = false }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [chats, setChats] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [title, setTitle] = useState('New chat');
  const privateMode = privateOnly;
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [editingMessage, setEditingMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [renaming, setRenaming] = useState(null);
  const [renameVal, setRenameVal] = useState('');
  const [confirmDel, setConfirmDel] = useState(null);
  const [wall, setWall] = useState('');
  const [listening, setListening] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('sb_theme') || '');
  const feed = useRef(null), fileInput = useRef(null), ta = useRef(null), rec = useRef(null), requestController = useRef(null);

  useEffect(() => () => requestController.current?.abort(), []);

  useEffect(() => {
    const previousTheme = document.documentElement.dataset.theme;
    if (privateOnly) document.documentElement.dataset.theme = 'dark';
    else {
      document.documentElement.dataset.theme = theme;
      if (theme) localStorage.setItem('sb_theme', theme);
    }
    return () => {
      if (privateOnly) {
        if (previousTheme) document.documentElement.dataset.theme = previousTheme;
        else delete document.documentElement.dataset.theme;
      }
    };
  }, [theme, privateOnly]);
  useEffect(() => { feed.current && feed.current.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy, wall]);
  useEffect(() => { const t = ta.current; if (t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 160) + 'px'; } }, [text]);
  useEffect(() => {
    const shortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); document.querySelector('.chatsearch')?.focus();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  const loadChats = useCallback(() => (user ? api('/chat/chats').then(setChats).catch(() => {}) : null), [user]);
  useEffect(() => { loadChats(); }, [loadChats]);

  function gate(question) {
    sessionStorage.setItem('sb_pending', question);
    setWall(question);
  }

  // After logging in, answer the question that was waiting.
  useEffect(() => {
    const p = sessionStorage.getItem('sb_pending');
    if (user && p) { sessionStorage.removeItem('sb_pending'); send(p); }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => chats.filter((c) => c.title.toLowerCase().includes(filter.toLowerCase())), [chats, filter]);
  const groupedChats = useMemo(() => {
    const today = [], recent = [], older = [];
    const start = new Date(); start.setHours(0, 0, 0, 0);
    shown.forEach((chat) => {
      const date = new Date(chat.updatedAt || chat.createdAt || 0);
      const age = start.getTime() - new Date(date).setHours(0, 0, 0, 0);
      if (Number.isFinite(age) && age === 0) today.push(chat);
      else if (Number.isFinite(age) && age <= 7 * 86400000) recent.push(chat);
      else older.push(chat);
    });
    return [['Today', today], ['Previous 7 days', recent], ['Older', older]].filter(([, list]) => list.length);
  }, [shown]);

  function newChat() { setChatId(null); setMsgs([]); setText(''); setEditingMessage(null); setTitle('New chat'); setWall(''); setOpen(false); }

  function togglePrivateChat() {
    if (privateOnly) {
      nav('/');
      return;
    }
    if (!user) {
      toast('Log in to start a private chat.', 'err');
      nav('/login', { state: { from: '/private-chat' } });
      return;
    }
    nav('/private-chat');
  }

  async function openChat(id) {
    try {
      const c = await api('/chat/chats/' + id);
      setChatId(c.id); setTitle(c.title); setWall('');
      setText(''); setEditingMessage(null);
      setMsgs(c.messages.map((m) => ({ key: m.id, ...m, role: m.role === 'user' ? 'user' : 'ai' })));
      setOpen(false);
    } catch (e) { toast(e.message, 'err'); }
  }

  function pick(f) {
    if (!f) return;
    if (!user) { toast('Log in to attach photos and files.', 'err'); return; }
    if (f.size > MAX_FILE) { toast('File is too large (maximum 8 MB).', 'err'); return; }
    setFile(f);
    setPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : '');
  }
  const clearFile = () => { setFile(null); setPreview(''); if (fileInput.current) fileInput.current.value = ''; };

  async function send(q = text, f = file, replaceTarget = editingMessage) {
    q = (q || '').trim();
    if ((!q && !f) || busy) return;
    if (!user && Number(localStorage.getItem('sb_guest_used') || 0) >= 1) { gate(q); return; }
    setText(''); setWall('');
    setEditingMessage(null);
    const targetIndex = replaceTarget ? msgs.findIndex((m) => m.key === replaceTarget.key) : -1;
    const priorMsgs = targetIndex >= 0 ? msgs.slice(0, targetIndex) : msgs;
    const tmp = { ...(replaceTarget || {}), key: replaceTarget ? replaceTarget.key : 'u' + Date.now(), role: 'user', text: q || 'Explain this attachment.', fresh: false,
      attachments: f ? [{ name: f.name, kind: f.type.startsWith('image/') ? 'image' : 'doc', url: preview }] : (replaceTarget?.attachments || []) };
    if (replaceTarget && targetIndex >= 0) setMsgs((m) => [...m.slice(0, targetIndex), tmp]);
    else setMsgs((m) => [...m, tmp]);
    clearFileKeepPreview();
    const controller = new AbortController();
    requestController.current = controller;
    setBusy(true);
    try {
      if (!user) {
        const r = await api('/chat/guest', { method: 'POST', body: { question: q, guestId: guestId() }, signal: controller.signal });
        localStorage.setItem('sb_guest_used', String(Number(localStorage.getItem('sb_guest_used') || 0) + 1));
        setMsgs((m) => [...m, { key: 'a' + Date.now(), role: 'ai', text: r.answer, via: r.via, fromNotes: r.fromNotes, sources: r.sources, fresh: true }]);
      } else if (privateMode) {
        const fd = new FormData();
        fd.append('question', q);
        fd.append('history', JSON.stringify(priorMsgs.slice(-8).map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', text: m.text }))));
        if (f) fd.append('file', f);
        const r = await api('/chat/private-ask', { method: 'POST', form: fd, signal: controller.signal });
        setMsgs((m) => [...(replaceTarget && targetIndex >= 0 ? m.slice(0, targetIndex + 1) : m), { key: 'a' + Date.now(), role: 'ai', ...r.assistant, fresh: true }]);
      } else if (replaceTarget && replaceTarget.id && chatId) {
        const r = await api(`/chat/chats/${chatId}/retry`, { method: 'POST', body: { messageId: replaceTarget.id, question: q }, signal: controller.signal });
        setTitle(r.title);
        setMsgs((m) => [...m.slice(0, targetIndex + 1).map((x) => (x.key === tmp.key ? { ...x, id: r.user.id, text: r.user.text } : x)), { key: r.assistant.id, role: 'ai', ...r.assistant, fresh: true }]);
        loadChats();
      } else {
        const fd = new FormData();
        fd.append('question', q);
        if (chatId) fd.append('chatId', chatId);
        if (f) fd.append('file', f);
        const r = await api('/chat/ask', { method: 'POST', form: fd, signal: controller.signal });
        setChatId(r.chatId); setTitle(r.title);
        setMsgs((m) => [...(replaceTarget && targetIndex >= 0 ? m.slice(0, targetIndex + 1) : m).map((x) => (x.key === tmp.key ? { ...x, id: r.user.id } : x)), { key: r.assistant.id, role: 'ai', ...r.assistant, fresh: true }]);
        loadChats();
      }
    } catch (e) {
      if (e.name === 'AbortError') return;
      if (e.data && e.data.code === 'LOGIN_REQUIRED') { if (!replaceTarget) setMsgs((m) => m.filter((x) => x.key !== tmp.key)); gate(q); }
      else setMsgs((m) => [...m, { key: 'e' + Date.now(), role: 'ai', text: e.message, error: true }]);
    } finally {
      if (requestController.current === controller) {
        requestController.current = null;
        setBusy(false);
      }
    }
  }
  function stopGenerating() {
    requestController.current?.abort();
    requestController.current = null;
    setBusy(false);
  }
  function clearFileKeepPreview() { setFile(null); if (fileInput.current) fileInput.current.value = ''; } // keep the blob URL alive for the message thumbnail

  async function regenerate() {
    if (busy || !chatId) return;
    const controller = new AbortController();
    requestController.current = controller;
    setBusy(true);
    try {
      const r = await api('/chat/regenerate', { method: 'POST', body: { chatId }, signal: controller.signal });
      setMsgs((m) => {
        const c = m.slice();
        for (let i = c.length - 1; i >= 0; i--) if (c[i].role === 'ai') { c.splice(i, 1); break; }
        return [...c, { key: r.assistant.id, role: 'ai', ...r.assistant, fresh: true }];
      });
    } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); }
    finally {
      if (requestController.current === controller) {
        requestController.current = null;
        setBusy(false);
      }
    }
  }

  async function vote(m, value) {
    if (!m.id || !chatId) return;
    const next = m.feedback === value ? null : value;
    setMsgs((l) => l.map((x) => (x.key === m.key ? { ...x, feedback: next } : x)));
    api(`/chat/chats/${chatId}/messages/${m.id}/feedback`, { method: 'PUT', body: { value: next } }).catch(() => {});
  }

  async function copyMsg(m) { toast((await copyText(m.text)) ? 'Copied to clipboard.' : 'Could not copy.', 'ok'); }
  async function copyUserMessage(m) { toast((await copyText(m.text)) ? 'Message copied.' : 'Could not copy.', 'ok'); }
  function editUserMessage(m) {
    setEditingMessage(m);
    setText(m.text);
    ta.current?.focus();
    ta.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function saveRename(id) {
    const t = renameVal.trim();
    setRenaming(null);
    if (!t) return;
    try { await api('/chat/chats/' + id, { method: 'PUT', body: { title: t } }); if (id === chatId) setTitle(t); loadChats(); }
    catch (e) { toast(e.message, 'err'); }
  }
  async function removeChat() {
    const id = confirmDel;
    setConfirmDel(null);
    try { await api('/chat/chats/' + id, { method: 'DELETE' }); if (id === chatId) newChat(); loadChats(); toast('Chat deleted.'); }
    catch (e) { toast(e.message, 'err'); }
  }

  function mic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Voice input is not supported in this browser. Try Chrome.', 'err'); return; }
    if (listening) { rec.current && rec.current.stop(); return; }
    const r = new SR();
    r.lang = 'en-IN'; r.interimResults = false;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' '); setText((v) => (v ? v + ' ' : '') + t); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r; r.start(); setListening(true);
  }

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  const lastAi = [...msgs].reverse().find((m) => m.role === 'ai' && !m.error);
  return (
    <div className={'app' + (open ? ' open' : '') + (collapsed ? ' sidebar-collapsed' : '') + (privateOnly ? ' private-chat-page' : '')}>
      {!privateOnly && <aside>
        <div className="sidebar-brandrow"><div className="brand"><span className="capmark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></span><span className="brandname">AbhyasSarthi</span></div><button className="sidebar-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed((v) => !v)}><Icon name="chevronLeft" size={15} /></button></div>
        <button className="newbtn" onClick={newChat}><Icon name="plus" size={16} /> <span>New chat</span></button>
        {user ? (
          <>
            <label className="search-wrap"><Icon name="search" size={14} /><input className="chatsearch" placeholder="Search chats" aria-label="Search chats" value={filter} onChange={(e) => setFilter(e.target.value)} /><kbd>⌘ K</kbd></label>
            <div className="hist">
              {!shown.length && <p className="muted small">{chats.length ? 'No chats match.' : 'Your chats will appear here.'}</p>}
              {groupedChats.map(([group, list]) => <section className="history-group" key={group}><h2>{group}</h2>{list.map((c) => (
                <div key={c._id} className={'hrow' + (c._id === chatId ? ' on' : '')}>
                  {renaming === c._id ? <input className="renamebox" autoFocus value={renameVal} onChange={(e) => setRenameVal(e.target.value)} onBlur={() => saveRename(c._id)} onKeyDown={(e) => { if (e.key === 'Enter') saveRename(c._id); if (e.key === 'Escape') setRenaming(null); }} /> : <>
                    <Icon name="message" size={13} className="history-icon" /><button className="h" title={c.title} onClick={() => openChat(c._id)}>{c.title}</button>
                    <button className="mini" aria-label="Rename chat" title="Rename" onClick={() => { setRenaming(c._id); setRenameVal(c.title); }}><Icon name="edit" size={13} /></button>
                    <button className="mini danger" aria-label="Delete chat" title="Delete" onClick={() => setConfirmDel(c._id)}><Icon name="trash" size={13} /></button>
                  </>}
                </div>
              ))}</section>)}
            </div>
            <div className="who">
              <button className="avatar-trigger" aria-label="Open account menu" aria-expanded={profileMenuOpen} title="Account menu" onClick={() => setProfileMenuOpen((v) => !v)}>
                {user.avatar ? <img className="av" src={user.avatar} alt="" referrerPolicy="no-referrer" /> : <span className="av">{(user.name || user.email || user.phone || 'U').slice(0, 2).toUpperCase()}</span>}
              </button>
              <div className="grow profile-label"><b>{user.name || 'Student'}</b><small className="muted">Personal workspace</small></div>
              <div className="profile-menu-wrap">
                <button className="profile-menu" aria-label="Account menu" aria-expanded={profileMenuOpen} title="Account menu" onClick={() => setProfileMenuOpen((v) => !v)}><Icon name="chevronDown" size={14} /></button>
                {profileMenuOpen && <div className="profile-popover" role="menu"><button className="logout-menu-item" role="menuitem" onClick={() => { setProfileMenuOpen(false); logout(); }}><FontAwesomeIcon icon={faRightFromBracket} />Log out</button></div>}
              </div>
            </div>
          </>
        ) : (
          <div className="guestbox">
            <b>You are using AbhyasSarthi as a guest.</b>
            <p className="muted small">Log in to keep asking, save your chats, attach photos and files, and use voice input.</p>
          </div>
        )}
        {!user && <div className="guest-actions"><Link className="btn wide guest-login-link" to="/login"><Icon name="user" size={15} /><span>Log in</span></Link><Link className="btn ghost wide guest-signup-link" to="/signup">Sign up free</Link></div>}
      </aside>}
      {!privateOnly && <div className="scrim" onClick={() => setOpen(false)} />}
      <main onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
        <header>
          <button className="icon menu" aria-label="Open menu" onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <div className="grow titlebox">{privateOnly ? <b className="private-page-title"><Icon name="lock" size={15} />Private chat</b> : <><div className="model-select"><b>Sarthi 2.0</b><Icon name="chevronDown" size={13} /></div><span className="conversation-title" title={title}>{title !== 'New chat' ? title : 'Notes first, AI to check and answer'}</span></>}</div>
          <div className="header-actions"><button className={'private-pill' + (privateMode ? ' active' : '')} type="button" aria-pressed={privateMode} onClick={togglePrivateChat} title={privateMode ? 'Exit private chat. This conversation will not be saved.' : 'Open a separate private chat that will not be saved.'}><Icon name={privateMode ? 'chevronLeft' : 'lock'} size={13} />{privateMode ? 'Exit private chat' : 'Private chat'}</button></div>
        </header>
        <div className="feed" ref={feed}>
          <div className="col">
            {!msgs.length && !wall && (
              <div className="empty">
                <div className="orb" aria-hidden="true" />
                <h1>What’s on your mind?</h1>
                <p>Ask a question, explore an idea, or make something new.</p>
                <div className="starter-label">TRY A STARTER</div>
                <div className="sugg">{IDEAS.map((idea, i) => <button className="starter-card" key={idea.title} style={{ animationDelay: i * 70 + 'ms' }} onClick={() => send(idea.prompt)}><span className={'starter-icon starter-icon-' + i}><Icon name={idea.icon} size={14} /></span><span className="starter-copy"><b>{idea.title}</b><small>{idea.detail}</small></span><span className="starter-arrow" aria-hidden="true"><Icon name="arrowUpRight" size={13} /></span></button>)}</div>
              </div>
            )}
            {msgs.map((m) =>
              m.role === 'user' ? (
                <div className="m u" key={m.key}><div className="user-message-wrap"><div className="b"><Attachments list={m.attachments} />{m.text}</div><div className="actions user-actions"><button className="message-action" data-tooltip="Edit" aria-label="Edit message" onClick={() => editUserMessage(m)} disabled={busy}><Icon name="edit" size={15} /></button><button className="message-action" data-tooltip="Retry" aria-label="Retry message" onClick={() => send(m.text, null, m)} disabled={busy}><Icon name="refresh" size={15} /></button><button className="message-action" data-tooltip="Copy" aria-label="Copy message" onClick={() => copyUserMessage(m)}><Icon name="copy" size={15} /></button></div></div></div>
              ) : (
                <div className="m a" key={m.key}>
                  <span className="av ai" aria-label="AbhyasSarthi"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></span>
                  <div className="b">
                    {m.error ? <p className="msg">{m.text}</p> : <Typed text={m.text} animate={m.fresh} />}
                    {!m.error && <Origin m={m} />}
                    {!m.error && (
                      <div className="actions">
                        <button title="Copy answer" aria-label="Copy answer" onClick={() => copyMsg(m)}><Icon name="copy" size={14} /> Copy</button>
                        {user && m.id && <button className={m.feedback === 'up' ? 'on' : ''} aria-label="Good answer" onClick={() => vote(m, 'up')}><Icon name="thumbsUp" size={14} /></button>}
                        {user && m.id && <button className={m.feedback === 'down' ? 'on' : ''} aria-label="Bad answer" onClick={() => vote(m, 'down')}><Icon name="thumbsDown" size={14} /></button>}
                        {user && !privateMode && lastAi && lastAi.key === m.key && <button aria-label="Regenerate answer" onClick={regenerate} disabled={busy}><Icon name="refresh" size={14} /> Regenerate</button>}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
            {busy && <div className="m a"><span className="av ai" aria-label="AbhyasSarthi"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></span><div className="dots"><i /><i /><i /></div></div>}
            {wall && (
              <div className="wall">
                <h3>Log in to keep searching</h3>
                <p className="muted">You have used your free search. Your question is saved and will be answered right after you log in:</p>
                <blockquote>{wall}</blockquote>
                <div className="row">
                  <button className="btn" onClick={() => nav('/login')}>Log in</button>
                  <button className="btn ghost" onClick={() => nav('/signup')}>Sign up free</button>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="dock">
          <div className="col">
            {editingMessage && <div className="editing-notice"><Icon name="edit" size={14} />Editing message<button aria-label="Cancel editing" title="Cancel editing" onClick={() => { setEditingMessage(null); setText(''); }}><Icon name="x" size={14} /></button></div>}
            {file && (
              <div className="attachchip">
                {preview ? <img src={preview} alt="" /> : <Icon name="file" size={18} />}
                <span className="grow">{file.name}</span>
                <button aria-label="Remove attachment" onClick={clearFile}><Icon name="x" size={16} /></button>
              </div>
            )}
            <div className="box" onPaste={(e) => { const f = e.clipboardData.files[0]; if (f) { e.preventDefault(); pick(f); } }}>
              <input ref={fileInput} type="file" hidden accept="image/*,.pdf,.txt,.md" onChange={(e) => pick(e.target.files[0])} />
              <textarea ref={ta} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} placeholder={file ? 'Ask something about this file' : 'Ask sarthi anything'} aria-label="Message" />
              <div className="composer-toolbar"><button className="icon composer-tool" title="Attach a photo or file" aria-label="Attach a photo or file" onClick={() => (user ? fileInput.current.click() : toast('Log in to attach photos and files.', 'err'))}><Icon name="plus" /></button><div className="tools-anchor"><button className="tools-button" aria-expanded={toolsOpen} onClick={() => setToolsOpen((v) => !v)}><Icon name="sliders" size={14} />Tools</button>{toolsOpen && <div className="tools-popover"><button onClick={() => { setToolsOpen(false); user ? fileInput.current.click() : toast('Log in to attach photos and files.', 'err'); }}><Icon name="paperclip" size={14} />Attach a file</button><button onClick={() => { setToolsOpen(false); mic(); }}><Icon name="mic" size={14} />Voice input</button></div>}</div></div>
              <button className={'icon mic-button' + (listening ? ' rec' : '')} title="Voice input" aria-label="Voice input" onClick={mic}><Icon name="mic" size={15} /></button>
              {busy ? <button className="send stop-generation" aria-label="Stop generating" title="Stop generating" onClick={stopGenerating}><Icon name="stop" size={16} /></button> : <button className="send" aria-label="Send" disabled={!text.trim() && !file} onClick={() => send()}><Icon name="arrowUp" size={18} /></button>}
            </div>
            <p className="note">{privateMode ? 'Private chat is not saved to your chat history. AbhyasSarthi can make mistakes; double-check important information.' : 'AbhyasSarthi can make mistakes. Double-check important information.'}</p>
          </div>
        </div>
        <button className="help-button" aria-label="Help" title="Help" onClick={() => toast('Ask a question, use Tools to attach a file or start voice input.', 'ok')}><Icon name="helpSmall" size={16} /></button>
      </main>
      {confirmDel && (
        <div className="modalback" onClick={() => setConfirmDel(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Delete chat" onClick={(e) => e.stopPropagation()}>
            <h3>Delete this chat?</h3>
            <p className="muted">This removes the chat and its messages. You cannot undo this.</p>
            <div className="row end"><button className="btn ghost" onClick={() => setConfirmDel(null)}>Cancel</button><button className="btn danger" onClick={removeChat}>Delete</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
