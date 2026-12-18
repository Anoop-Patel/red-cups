/* Admin authentication. With VITE_API_BASE_URL set it calls POST /auth/login
 * and stores the JWT; otherwise it checks the demo credentials locally. */
import { DEMO_CREDENTIALS, STORAGE_KEYS } from '@/config/constants';
import type { Admin } from '@/types';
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

const saveSession = (admin: Admin, token: string) =>
  mockDb.write<Session>(STORAGE_KEYS.session, { admin, token, issuedAt: new Date().toISOString() });

export const authService = {
  getSession(): Session | null {
    return mockDb.read<Session | null>(STORAGE_KEYS.session, null);
  },

  async login(email: string, password: string): Promise<Admin> {
    if (USE_API) {
      const { token, admin } = await http.post<{ token: string; admin: Admin }>('/auth/login', { email: email.trim(), password });
      saveSession(admin, token);
      return admin;
    }
    await delay(null, 400);
    if (email.trim().toLowerCase() !== DEMO_CREDENTIALS.email || password !== DEMO_CREDENTIALS.password) {
      throw new Error('Incorrect email or password');
    }
    saveSession(DEMO_ADMIN, `mock.${Date.now()}`);
    return DEMO_ADMIN;
  },

  async logout(): Promise<void> {
    mockDb.remove(STORAGE_KEYS.session);
  },
};
