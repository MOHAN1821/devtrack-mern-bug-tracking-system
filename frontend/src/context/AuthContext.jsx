import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('devtrack-token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('devtrack-token')));

  const logout = useCallback(() => {
    localStorage.removeItem('devtrack-token');
    setToken(null);
    setUser(null);
  }, []);

  // Restore the session from the stored JWT on page load.
  useEffect(() => {
    if (!token) { setLoading(false); return; }
    authApi.me().then((d) => setUser(d.user)).catch(logout).finally(() => setLoading(false));
  }, [token, logout]);

  useEffect(() => {
    window.addEventListener('devtrack:logout', logout);
    return () => window.removeEventListener('devtrack:logout', logout);
  }, [logout]);

  const handleAuth = ({ token: t, user: u }) => {
    localStorage.setItem('devtrack-token', t);
    setToken(t);
    setUser(u);
  };
  const login = async (body) => handleAuth(await authApi.login(body));
  const register = async (body) => handleAuth(await authApi.register(body));

  const value = useMemo(() => ({ user, token, loading, login, register, logout, setUser, isAdmin: user?.role === 'admin' }), [user, token, loading, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
