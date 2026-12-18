/* Admin authentication. With VITE_API_BASE_URL set it calls POST /auth/login
 * and stores the JWT; otherwise it checks the demo credentials locally. */
import { DEMO_CREDENTIALS, STORAGE_KEYS } from '@/config/constants';
import { ValidationError, type Admin, type ChangePasswordInput } from '@/types';
import { http, USE_API } from './http';
import { delay, mockDb } from './storage';

interface Session {
  admin: Admin;
  token: string;
  issuedAt: string;
}

const DEMO_ADMIN: Admin = {
  id: 'adm_1',
  name: 'Event Admin',
  email: DEMO_CREDENTIALS.email,
  role: 'admin',
  avatarInitials: 'EA',
};

// Mock mode only: lets "Change password" work offline too
const mockPassword = () => mockDb.read<string>(STORAGE_KEYS.mockPassword, DEMO_CREDENTIALS.password);

/** Same rules and messages as the API, so the dialog can show them before submitting. */
export const validatePasswordChange = (v: ChangePasswordInput): Partial<Record<keyof ChangePasswordInput, string>> => {
  const e: Partial<Record<keyof ChangePasswordInput, string>> = {};
  if (!v.currentPassword) e.currentPassword = 'Enter your current password';
  if (!v.newPassword) e.newPassword = 'Enter a new password';
  else if (v.newPassword.length < 8) e.newPassword = 'Use at least 8 characters';
  else if (v.newPassword.length > 128) e.newPassword = 'Use at most 128 characters';
  else if (v.newPassword.trim() !== v.newPassword) e.newPassword = 'Password cannot start or end with a space';
  else if (v.newPassword === v.currentPassword) e.newPassword = 'Choose a password different from the current one';
  if (!e.newPassword && v.confirmPassword !== v.newPassword) e.confirmPassword = 'Passwords do not match';
  return e;
};

const saveSession = (admin: Admin, token: string) =>
  mockDb.write<Session>(STORAGE_KEYS.session, { admin, token, issuedAt: new Date().toISOString() });

export const authService = {
  getSession(): Session | null {
    return mockDb.read<Session | null>(STORAGE_KEYS.session, null);
  },

  async login(email: string, password: string): Promise<Admin> {
    if (USE_API) {
      const { token, admin } = await http.post<{ token: string; admin: Admin }>('/auth/login', { identifier: email.trim(), password });
      saveSession(admin, token);
      return admin;
    }
    await delay(null, 400);
    if (email.trim().toLowerCase() !== DEMO_CREDENTIALS.email || password !== mockPassword()) {
      throw new Error('Incorrect email/mobile or password');
    }
    saveSession(DEMO_ADMIN, `mock.${Date.now()}`);
    return DEMO_ADMIN;
  },

  /** POST /auth/change-password – other sessions are signed out; this one gets a fresh token. */
  async changePassword(input: ChangePasswordInput): Promise<Admin> {
    const fields = validatePasswordChange(input);
    if (Object.keys(fields).length) throw new ValidationError('Please fix the highlighted fields', fields);
    if (USE_API) {
      const { token, admin } = await http.post<{ token: string; admin: Admin }>('/auth/change-password', input);
      saveSession(admin, token);
      return admin;
    }
    await delay(null, 300);
    if (input.currentPassword !== mockPassword()) {
      throw new ValidationError('Current password is incorrect', { currentPassword: 'Current password is incorrect' });
    }
    mockDb.write(STORAGE_KEYS.mockPassword, input.newPassword);
    return DEMO_ADMIN;
  },

  async logout(): Promise<void> {
    mockDb.remove(STORAGE_KEYS.session);
  },
};
