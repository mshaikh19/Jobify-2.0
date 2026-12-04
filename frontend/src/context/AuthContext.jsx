import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'jobify_token';
const REFRESH_KEY = 'jobify_refresh_token';
const USER_KEY = 'jobify_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  const persist = useCallback((t, u, r) => {
    if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY);
    if (r) localStorage.setItem(REFRESH_KEY, r); else localStorage.removeItem(REFRESH_KEY);
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u)); else localStorage.removeItem(USER_KEY);
    setToken(t); setUser(u); setIsAuthenticated(!!t);
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authAPI.login(credentials);
    const data = res.data;
    const t = data.access_token || data.token;
    const r = data.refresh_token || null;
    const u = data.user || (await authAPI.me()).data;
    persist(t, u, r);
    return u;
  }, [persist]);

  const register = useCallback(async (data) => {
    const res = await authAPI.register(data);
    const d = res.data;
    const t = d.access_token || d.token;
    const r = d.refresh_token || null;
    const u = d.user || (t ? (await authAPI.me()).data : null);
    if (t) persist(t, u, r);
    return d;
  }, [persist]);

  const logout = useCallback(() => {
    persist(null, null, null);
  }, [persist]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authAPI.me();
      const u = res.data;
      persist(token, u, localStorage.getItem(REFRESH_KEY));
      return u;
    } catch {
      logout();
      return null;
    }
  }, [token, persist, logout]);

  useEffect(() => {
    (async () => {
      if (token) {
        try {
          const res = await authAPI.me();
          persist(token, res.data, localStorage.getItem(REFRESH_KEY));
        } catch {
          persist(null, null, null);
        }
      }
      setLoading(false);
    })();
  }, []); // eslint-disable-line

  const value = { user, token, isAuthenticated, loading, login, register, logout, refreshUser, setUser };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
