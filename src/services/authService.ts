/* Mock admin authentication. Replace with POST /auth/login returning a
 * token; keep the same Admin shape for the UI. */
import { DEMO_CREDENTIALS, STORAGE_KEYS } from '@/config/constants';
import type { Admin } from '@/types';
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

export const authService = {
  getSession(): Session | null {
    return mockDb.read<Session | null>(STORAGE_KEYS.session, null);
  },

  async login(email: string, password: string): Promise<Admin> {
    await delay(null, 400);
    if (email.trim().toLowerCase() !== DEMO_CREDENTIALS.email || password !== DEMO_CREDENTIALS.password) {
      throw new Error('Incorrect email or password');
    }
    const session: Session = { admin: DEMO_ADMIN, token: `mock.${Date.now()}`, issuedAt: new Date().toISOString() };
    mockDb.write(STORAGE_KEYS.session, session);
    return DEMO_ADMIN;
  },

  async logout(): Promise<void> {
    mockDb.remove(STORAGE_KEYS.session);
  },
};
