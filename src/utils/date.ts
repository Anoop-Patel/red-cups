/** Date helpers. All "dates" are stored as yyyy-mm-dd in local time. */

const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = (): string => toISODate(new Date());

export const nowISO = (): string => new Date().toISOString();

/** Parse yyyy-mm-dd as a local date (avoids UTC off-by-one). */
export const parseISODate = (s: string): Date => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const addDays = (iso: string, days: number): string => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const isWithin = (iso: string, from?: string, to?: string): boolean => {
  const d = iso.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
};

export const daysBetween = (fromIso: string, toIso: string): string[] => {
  const out: string[] = [];
  let cur = fromIso;
  let guard = 0;
  while (cur <= toIso && guard < 400) {
    out.push(cur);
    cur = addDays(cur, 1);
    guard += 1;
  }
  return out;
};
