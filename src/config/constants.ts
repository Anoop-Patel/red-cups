import type { Gender, PaymentMethod, PaymentStatus, RegistrationStatus } from '@/types';

const PRODUCTION_API_URL = 'https://red-cups-be.vercel.app/api';

function resolveApiBaseUrl(): string {
  const raw = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim();
  if (raw.toLowerCase() === 'mock') return '';
  if (raw) return raw.replace(/\/+$/, '');
  return import.meta.env.PROD ? PRODUCTION_API_URL : '';
}

/** Brand & app-wide configuration. UI components read from here, never hardcode. */
export const APP_CONFIG = {
  brandName: 'Red Cups',
  tagline: 'Event & Guest Management',
  currency: 'INR',
  locale: 'en-IN',
  idYear: new Date().getFullYear(),
  /** Simulated network latency for mock services (ms) */
  mockLatencyMs: 180,
  /**
   * Base URL of the API. Set VITE_API_BASE_URL to override.
   * Production builds default to the deployed backend; dev builds default to
   * the offline LocalStorage mock. VITE_API_BASE_URL=mock forces the mock.
   */
  apiBaseUrl: resolveApiBaseUrl(),
} as const;

/** Offline mock login – local development only; stripped from production builds. */
export const DEMO_CREDENTIALS: { email: string; password: string } = import.meta.env.DEV
  ? { email: 'admin@redcups.in', password: 'admin123' }
  : { email: '', password: '' };

export const STORAGE_KEYS = {
  guests: 'rc_guests',
  events: 'rc_events',
  payments: 'rc_payments',
  receipts: 'rc_receipts',
  settings: 'rc_settings',
  session: 'rc_session',
  counters: 'rc_counters',
  seeded: 'rc_seeded_v1',
  mockPassword: 'rc_mock_password',
} as const;

export const GENDERS: Gender[] = ['Male', 'Female', 'Other'];
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];
export const PAYMENT_STATUSES: PaymentStatus[] = ['Paid', 'Partially Paid', 'Pending'];
export const REGISTRATION_STATUSES: RegistrationStatus[] = ['Open', 'Closed'];

export interface CountryCode {
  code: string;
  label: string;
  /** Allowed national number length range */
  min: number;
  max: number;
  /** Optional stricter pattern for the national number */
  pattern?: RegExp;
}

export const COUNTRY_CODES: CountryCode[] = [
  { code: '+91', label: 'India (+91)', min: 10, max: 10, pattern: /^[6-9]\d{9}$/ },
  { code: '+971', label: 'UAE (+971)', min: 8, max: 9 },
  { code: '+1', label: 'USA / Canada (+1)', min: 10, max: 10 },
  { code: '+44', label: 'UK (+44)', min: 10, max: 10 },
  { code: '+61', label: 'Australia (+61)', min: 9, max: 9 },
  { code: '+65', label: 'Singapore (+65)', min: 8, max: 8 },
  { code: '+977', label: 'Nepal (+977)', min: 10, max: 10 },
];

export const STATUS_TONE: Record<PaymentStatus, 'success' | 'warning' | 'error'> = {
  Paid: 'success',
  'Partially Paid': 'warning',
  Pending: 'error',
};

export const PAGE_SIZE_OPTIONS = [10, 20, 50];
export const DEFAULT_PAGE_SIZE = 10;

export const ROUTES = {
  login: '/login',
  dashboard: '/',
  guests: '/guests',
  guestNew: '/guests/new',
  guestDetails: (id: string) => `/guests/${id}`,
  guestEdit: (id: string) => `/guests/${id}/edit`,
  payments: '/payments',
  events: '/events',
  receipts: '/receipts',
  receiptDetails: (id: string) => `/receipts/${id}`,
  reports: '/reports',
  settings: '/settings',
  more: '/more',
  verify: (token: string) => `/verify/${token}`,
} as const;
