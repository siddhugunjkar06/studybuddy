import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const DEPTS = ['CO', 'EE', 'AN', 'ET'];

export default function Admin() {
  const [tab, setTab] = useState('subjects');
  const [subjects, setSubjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [f, setF] = useState({ name: '', code: '', department: 'CO', semester: 5 });
  const [msg, setMsg] = useState('');

  const load = () => {
    api('/subjects').then(setSubjects);
    api('/admin/users').then(setUsers);
    api('/admin/stats').then(setStats);
  };
  useEffect(load, []);
  const teachers = users.filter((u) => u.role === 'teacher' && u.approved);

  async function addSubject(e) {
    e.preventDefault(); setMsg('');
    try { await api('/subjects', { method: 'POST', body: f }); setF({ ...f, name: '', code: '' }); load(); }
    catch (err) { setMsg(err.message); }
  }
  async function assign(s, ids) { await api(`/subjects/${s._id}/teachers`, { method: 'PUT', body: { teachers: ids } }); load(); }
  async function delSubject(s) { if (confirm(`Delete ${s.name} and all its material?`)) { await api('/subjects/' + s._id, { method: 'DELETE' }); load(); } }
  async function approve(u) { await api(`/admin/users/${u._id}/approve`, { method: 'PUT' }); load(); }
  async function delUser(u) { if (confirm(`Delete ${u.name}?`)) { await api('/admin/users/' + u._id, { method: 'DELETE' }); load(); } }

  return (
    <>
      {stats && (
        <div className="stats">
          {[['Students', stats.students], ['Teachers', stats.teachers], ['Pending teachers', stats.pending], ['Subjects', stats.subjects], ['Files', stats.materials], ['Chats', stats.chats], ['Quiz attempts', stats.quizAttempts]]
            .map(([k, v]) => <div className="card stat" key={k}><b>{v}</b><span className="muted">{k}</span></div>)}
        </div>
      )}
      <div className="tabs">
        <button className={tab === 'subjects' ? 'on' : ''} onClick={() => setTab('subjects')}>Subjects</button>
        <button className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>Users</button>
      </div>

      {tab === 'subjects' && (
        <>
          <form className="card" onSubmit={addSubject}>
            <h3>Add a subject</h3>
            <div className="grid">
              <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
              <label>Code<input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></label>
              <label>Department<select value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })}>{DEPTS.map((d) => <option key={d}>{d}</option>)}</select></label>
              <label>Semester<select value={f.semester} onChange={(e) => setF({ ...f, semester: e.target.value })}>{[1, 2, 3, 4, 5, 6].map((s) => <option key={s}>{s}</option>)}</select></label>
            </div>
            {msg && <p className="msg">{msg}</p>}
            <button className="btn">Add subject</button>
          </form>
          <div className="card">
            <h3>Subjects</h3>
            {!subjects.length ? <p className="muted">No subjects yet.</p> : (
              <div className="table-wrap"><table className="tbl"><thead><tr><th>Subject</th><th>Dept · Sem</th><th>Teacher</th><th /></tr></thead>
                <tbody>{subjects.map((s) => (
                  <tr key={s._id}><td>{s.name} <span className="muted">{s.code}</span></td><td>{s.department} · {s.semester}</td>
                    <td>
                      <select value={(s.teachers[0] && s.teachers[0]._id) || ''} onChange={(e) => assign(s, e.target.value ? [e.target.value] : [])}>
                        <option value="">Not assigned</option>
                        {teachers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                      </select>
                    </td>
                    <td><button className="link danger" onClick={() => delSubject(s)}>Delete</button></td></tr>
                ))}</tbody></table></div>
            )}
          </div>
        </>
      )}

      {tab === 'users' && (
        <div className="card">
          <h3>Users</h3>
          <div className="table-wrap"><table className="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Dept · Sem</th><th>Status</th><th /></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u._id}><td>{u.name}</td><td>{u.email || u.phone}</td><td>{u.role}</td><td>{u.department || '-'}{u.semester ? ' · ' + u.semester : ''}</td>
                <td>{u.approved ? 'Active' : 'Waiting for approval'}</td>
                <td>{!u.approved && <button className="link" onClick={() => approve(u)}>Approve</button>}{u.role !== 'admin' && <button className="link danger" onClick={() => delUser(u)}>Delete</button>}</td></tr>
            ))}</tbody></table></div>
        </div>
      )}
    </>
  );
}
