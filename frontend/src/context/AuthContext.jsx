import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('tp_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('tp_token') || '');
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  const fetchHealth = async () => {
    try {
      const res = await api.get('/health');
      setHealth(res.data?.data || null);
    } catch {
      setHealth(null);
    }
  };

  useEffect(() => {
    fetchHealth();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.data);
        localStorage.setItem('tp_user', JSON.stringify(res.data.data));
      })
      .catch(() => {
        setToken('');
        setUser(null);
        localStorage.removeItem('tp_token');
        localStorage.removeItem('tp_user');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const parseAuthPayload = (res) => {
    const payload = res?.data?.data;
    if (!payload || !payload.token || !payload.user) {
      throw new Error(
        'Unexpected response from server (missing auth token). Verify VITE_API_URL points to the backend API and not the frontend site.'
      );
    }
    return payload;
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: t, user: u } = parseAuthPayload(res);
    localStorage.setItem('tp_token', t);
    localStorage.setItem('tp_user', JSON.stringify(u));
    setToken(t);
    setUser(u);
    return u;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { token: t, user: u } = parseAuthPayload(res);
    localStorage.setItem('tp_token', t);
    localStorage.setItem('tp_user', JSON.stringify(u));
    setToken(t);
    setUser(u);
    return u;
  };

  const logout = () => {
    localStorage.removeItem('tp_token');
    localStorage.removeItem('tp_user');
    setToken('');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, health, refreshHealth: fetchHealth, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
