import { APP_CONFIG } from '@/config/constants';
import { parseISODate } from './date';

const currencyFmt = new Intl.NumberFormat(APP_CONFIG.locale, {
  style: 'currency',
  currency: APP_CONFIG.currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const numberFmt = new Intl.NumberFormat(APP_CONFIG.locale, { maximumFractionDigits: 2 });

/** ₹2,000 */
export const formatCurrency = (n: number): string => currencyFmt.format(Number(n) || 0);

/** "Rs. 2,000" – for contexts where the ₹ glyph is unavailable (PDF core fonts). */
export const formatCurrencyPlain = (n: number): string => `Rs. ${numberFmt.format(Number(n) || 0)}`;

export const formatNumber = (n: number): string => numberFmt.format(Number(n) || 0);

/** Compact amounts for chart axes: ₹1.2L, ₹45K */
export const formatCompactCurrency = (n: number): string => {
  const abs = Math.abs(n);
  const trim = (v: number) => String(Math.round(v * 100) / 100);
  if (abs >= 1e7) return `₹${trim(n / 1e7)}Cr`;
  if (abs >= 1e5) return `₹${trim(n / 1e5)}L`;
  if (abs >= 1e3) return `₹${trim(n / 1e3)}K`;
  return `₹${Math.round(n)}`;
};

export const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = iso.length <= 10 ? parseISODate(iso) : new Date(iso);
  return d.toLocaleDateString(APP_CONFIG.locale, { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatShortDate = (iso: string): string => {
  const d = parseISODate(iso);
  return d.toLocaleDateString(APP_CONFIG.locale, { day: '2-digit', month: 'short' });
};

export const formatDateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(APP_CONFIG.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** +91 98765 43210 */
export const formatPhone = (countryCode: string, mobile: string): string => {
  if (!mobile) return 'No mobile number';
  if (countryCode === '+91' && mobile.length === 10) return `${countryCode} ${mobile.slice(0, 5)} ${mobile.slice(5)}`;
  return `${countryCode} ${mobile}`;
};

/** +91 98XXX XX210 – used on the public verification page */
export const maskPhone = (countryCode: string, mobile: string): string => {
  if (!mobile) return '';
  if (mobile.length < 5) return `${countryCode} ${mobile}`;
  return `${countryCode} ${mobile.slice(0, 2)}${'X'.repeat(mobile.length - 5)}${mobile.slice(-3)}`;
};

export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;
