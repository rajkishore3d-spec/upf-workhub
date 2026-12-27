import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../lib/api';

export interface User {
  id: string;
  name: string;
  role: 'owner' | 'employee';
  employeeId?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (pin: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('hrc_token');
    const storedUser = localStorage.getItem('hrc_user');
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('hrc_token');
        localStorage.removeItem('hrc_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (pin: string) => {
    const res = await api.post('/auth/login', { pin });
    const { token: t, user: u } = res.data;
    localStorage.setItem('hrc_token', t);
    localStorage.setItem('hrc_user', JSON.stringify(u));
    setToken(t);
    setUser(u);

    if ((window as any).electronAgent) {
      try {
        await (window as any).electronAgent.start(pin);
      } catch (err) {
        console.error('[ElectronAgent] Failed to start:', err);
      }
    }
  };

  const logout = () => {
    if ((window as any).electronAgent) {
      (window as any).electronAgent.stop();
    }
    localStorage.removeItem('hrc_token');
    localStorage.removeItem('hrc_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
