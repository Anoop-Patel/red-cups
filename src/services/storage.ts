/* ------------------------------------------------------------------ *
 * Mock persistence adapter (LocalStorage).
 *
 * This is the ONLY module that touches window.localStorage for domain
 * data. When a real backend is connected, the services stop calling
 * `mockDb` and call the HTTP client (`services/http.ts`) instead; the
 * UI does not change.
 * ------------------------------------------------------------------ */
import { APP_CONFIG, STORAGE_KEYS } from '@/config/constants';
import { buildSeedData } from '@/mock/seed';

type Key = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

const read = <T,>(key: Key, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = <T,>(key: Key, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Quota exceeded or private mode – surface a readable error to the caller
    throw new Error('Could not save data on this device. Storage may be full or disabled.', { cause: err });
  }
};

const remove = (key: Key): void => localStorage.removeItem(key);

/** Simulate network latency so loading states are exercised like with a real API. */
export const delay = <T,>(value: T, ms: number = APP_CONFIG.mockLatencyMs): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

type Counters = { guest: number; receipt: number; txn: number };

export const nextSequence = (name: keyof Counters): number => {
  const counters = read<Counters>(STORAGE_KEYS.counters, { guest: 0, receipt: 0, txn: 0 });
  counters[name] += 1;
  write(STORAGE_KEYS.counters, counters);
  return counters[name];
};

export const seedIfNeeded = (): void => {
  if (localStorage.getItem(STORAGE_KEYS.seeded)) return;
  const seed = buildSeedData();
  write(STORAGE_KEYS.events, seed.events);
  write(STORAGE_KEYS.guests, seed.guests);
  write(STORAGE_KEYS.payments, seed.payments);
  write(STORAGE_KEYS.receipts, seed.receipts);
  write(STORAGE_KEYS.counters, seed.counters);
  localStorage.setItem(STORAGE_KEYS.seeded, new Date().toISOString());
};

export const resetDemoData = (): void => {
  [
    STORAGE_KEYS.events,
    STORAGE_KEYS.guests,
    STORAGE_KEYS.payments,
    STORAGE_KEYS.receipts,
    STORAGE_KEYS.counters,
    STORAGE_KEYS.seeded,
  ].forEach((k) => remove(k as Key));
  seedIfNeeded();
};

export const mockDb = { read, write, remove };
