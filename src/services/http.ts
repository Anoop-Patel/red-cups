/* ------------------------------------------------------------------ *
 * HTTP client for the future backend. Not used by the mock build.
 *
 * To connect a backend: set VITE_API_BASE_URL, then replace the body of
 * each service method (guestService.list → http.get<Guest[]>('/guests'),
 * etc.). Method names and return types are already the contract the UI
 * depends on, so pages and components do not need to change.
 * ------------------------------------------------------------------ */
import { APP_CONFIG, STORAGE_KEYS } from '@/config/constants';

const authHeader = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    const token = raw ? (JSON.parse(raw) as { token?: string }).token : undefined;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
};

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${APP_CONFIG.apiBaseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const message = await res.text().catch(() => res.statusText);
    throw new Error(message || `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const http = {
  get: <T,>(path: string) => request<T>('GET', path),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T,>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T,>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T,>(path: string) => request<T>('DELETE', path),
};
