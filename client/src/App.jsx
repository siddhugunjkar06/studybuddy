import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import PhoneLogin from './pages/PhoneLogin.jsx';
import CompleteProfile from './pages/CompleteProfile.jsx';
import Chat from './pages/Chat.jsx';
import Teacher from './pages/Teacher.jsx';
import Admin from './pages/Admin.jsx';

const homeOf = (u) => (u.role === 'admin' ? '/admin' : u.role === 'teacher' ? '/teacher' : '/');

function Staff({ role, children }) {
  const { user, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeOf(user)} replace />;
  return (
    <div className="page">
      <div className="topbar">
        <div className="brand"><span className="capmark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m1.5 8.2 10.5-5 10.5 5L12 13.1 1.5 8.2Zm4 3.3 6.5 3.1 6.5-3.1v5.2c-3.7 2.8-9.3 2.8-13 0v-5.2Zm14-1.5 1.5-.7v6h-1.5v-5.3Z" /></svg></span>AbhyasSarthi</div>
        <div className="grow" />
        <span className="muted">{user.name || user.email} ({user.role})</span>
        <button className="btn ghost" onClick={logout}>Log out</button>
      </div>
      {children}
    </div>
  );
}

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="center"><div className="spinner" aria-label="Loading" /></div>;
  const needsProfile = user && !user.profileComplete && user.role !== 'admin';
  const guestOnly = (el) => (user ? <Navigate to={needsProfile ? '/profile' : homeOf(user)} replace /> : el);

  return (
    <Routes>
      <Route path="/" element={user && user.role !== 'student' ? <Navigate to={homeOf(user)} replace /> : needsProfile ? <Navigate to="/profile" replace /> : <Chat key="regular-chat" />} />
      <Route path="/private-chat" element={user ? (needsProfile ? <Navigate to="/profile" replace /> : <Chat key="private-chat" privateOnly />) : <Navigate to="/login" replace state={{ from: '/private-chat' }} />} />
      <Route path="/login" element={guestOnly(<Login />)} />
      <Route path="/signup" element={guestOnly(<Signup />)} />
      <Route path="/verify" element={guestOnly(<VerifyEmail />)} />
      <Route path="/phone" element={guestOnly(<PhoneLogin />)} />
      <Route path="/profile" element={user ? (needsProfile ? <CompleteProfile /> : <Navigate to={homeOf(user)} replace />) : <Navigate to="/login" replace />} />
      <Route path="/teacher" element={<Staff role="teacher"><Teacher /></Staff>} />
      <Route path="/admin" element={<Staff role="admin"><Admin /></Staff>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
