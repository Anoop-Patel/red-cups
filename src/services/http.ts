/* ------------------------------------------------------------------ *
 * HTTP client for the Red Cups API (used when VITE_API_BASE_URL is set).
 *
 * The API answers errors as { error: { code, message, fields? } }.
 * - field errors become a ValidationError so forms highlight them
 * - 401 clears the session and fires `rc:unauthorized` (AuthContext
 *   listens and sends the admin back to the login screen)
 * ------------------------------------------------------------------ */
import { APP_CONFIG, STORAGE_KEYS } from '@/config/constants';
import { ValidationError } from '@/types';

/** True when the app talks to the real backend instead of the LocalStorage mock. */
export const USE_API = !!APP_CONFIG.apiBaseUrl;

export const UNAUTHORIZED_EVENT = 'rc:unauthorized';
/** Fired after every successful create/update/delete so the app reloads its data. */
export const DATA_CHANGED_EVENT = 'rc:data-changed';

export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

export const isNotFound = (err: unknown) => err instanceof HttpError && err.status === 404;

/** Resolve to null instead of throwing for a missing record. */
export const nullOn404 = async <T,>(p: Promise<T>): Promise<T | null> => {
  try {
    return await p;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
};

const authHeader = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    const token = raw ? (JSON.parse(raw) as { token?: string }).token : undefined;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
};

interface ApiErrorBody {
  error?: { code?: string; message?: string; fields?: Record<string, string> };
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${APP_CONFIG.apiBaseUrl.replace(/\/$/, '')}${path}`, {
      method,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...authHeader() },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new HttpError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.ok) {
    const result = res.status === 204 ? (undefined as T) : ((await res.json()) as T);
    if (method !== 'GET' && !path.startsWith('/auth/')) window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
    return result;
  }

  const data = (await res.json().catch(() => ({}))) as ApiErrorBody;
  const message = data.error?.message || res.statusText || `Request failed (${res.status})`;

  if (res.status === 401 && !path.startsWith('/auth/login')) {
    localStorage.removeItem(STORAGE_KEYS.session);
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (data.error?.fields && Object.keys(data.error.fields).length) throw new ValidationError(message, data.error.fields);
  throw new HttpError(res.status, data.error?.code ?? 'HTTP_ERROR', message);
}

export const http = {
  get: <T,>(path: string) => request<T>('GET', path),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T,>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T,>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T,>(path: string) => request<T>('DELETE', path),
};
