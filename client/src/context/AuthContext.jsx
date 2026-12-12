import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { setUnauthorizedHandler, tokenStore } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Restore the session from a stored token.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.data.user))
      .catch(() => tokenStore.clear())
      .finally(() => setBootstrapping(false));
  }, [logout]);

  const handleAuth = (res) => {
    const { user: u, token } = res.data.data;
    tokenStore.set(token);
    setUser(u);
    return u;
  };

  const login = useCallback(async (email, password) => handleAuth(await api.post('/auth/login', { email, password })), []);
  const register = useCallback(async (payload) => handleAuth(await api.post('/auth/register', payload)), []);

  const value = useMemo(
    () => ({ user, role: user?.role, isAuthenticated: Boolean(user), bootstrapping, login, register, logout }),
    [user, bootstrapping, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
