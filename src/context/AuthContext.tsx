import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authService } from '@/services/authService';
import { UNAUTHORIZED_EVENT } from '@/services/http';
import type { Admin, ChangePasswordInput } from '@/types';

interface AuthContextValue {
  admin: Admin | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
  /** True when signed in to a sandbox workspace (sample data, not real) */
  isTestWorkspace: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(() => authService.getSession()?.admin ?? null);

  const login = useCallback(async (email: string, password: string) => {
    setAdmin(await authService.login(email, password));
  }, []);

  // The API rejected our token (expired / revoked): drop back to the login screen
  useEffect(() => {
    const onUnauthorized = () => setAdmin(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setAdmin(null);
  }, []);

  const changePassword = useCallback(async (input: ChangePasswordInput) => {
    setAdmin(await authService.changePassword(input));
  }, []);

  const value = useMemo(
    () => ({
      admin,
      isAuthenticated: !!admin,
      login,
      logout,
      changePassword,
      isTestWorkspace: !!admin?.workspace && admin.workspace !== 'main',
    }),
    [admin, login, logout, changePassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
