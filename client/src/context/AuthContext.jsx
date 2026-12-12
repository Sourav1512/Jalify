import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const refreshUser = useCallback(async () => {
    setLoading(true);
    setAuthError('');
    try {
      const res = await api.get('/auth/me');
      const currentUser = res.data?.data?.user;
      if (!currentUser) throw new Error('Session response did not contain a user.');
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      if (error.response?.status === 401) {
        setUser(null);
        return null;
      }
      setAuthError('Unable to verify your session. Check your connection and retry.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials) => {
    const res = await api.post('/auth/login', credentials);
    const loggedInUser = res.data?.data?.user;
    if (!loggedInUser) throw new Error('Login response did not contain a user.');
    setUser(loggedInUser);
    setAuthError('');
    return loggedInUser;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const createdUser = res.data?.data?.user;
    if (!createdUser) throw new Error('Registration response did not contain a user.');
    setUser(createdUser);
    setAuthError('');
    return {
      message: res.data?.message,
      verificationEmailSent: res.data?.data?.verificationEmailSent,
    };
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
    setAuthError('');
  };

  return (
    <AuthContext.Provider value={{ user, loading, authError, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
