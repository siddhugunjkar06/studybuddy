import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!tokenStore.get()) { setReady(true); return; }
    api('/auth/me').then((r) => setUser(r.user)).catch(() => tokenStore.clear()).finally(() => setReady(true));
  }, []);

  const login = (token, u) => { tokenStore.set(token); setUser(u); };
  const logout = () => { tokenStore.clear(); setUser(null); };
  return <Ctx.Provider value={{ user, setUser, ready, login, logout }}>{children}</Ctx.Provider>;
}
