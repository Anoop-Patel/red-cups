import { COUNTRY_CODES } from '@/config/constants';

export const isBlank = (v: unknown): boolean => v === undefined || v === null || String(v).trim() === '';

export const digitsOnly = (v: string): string => v.replace(/\D/g, '');

export const isValidAmount = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Max 2 decimal places */
export const hasValidPrecision = (n: number): boolean => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export const validateMobile = (countryCode: string, mobile: string): string | null => {
  const digits = digitsOnly(mobile);
  if (!digits) return null; // optional – a guest can be registered without a number
  const rule = COUNTRY_CODES.find((c) => c.code === countryCode);
  if (!rule) {
    return digits.length >= 6 && digits.length <= 14 ? null : 'Enter a valid mobile number';
  }
  if (digits.length < rule.min || digits.length > rule.max) {
    return rule.min === rule.max
      ? `Mobile number must be ${rule.min} digits`
      : `Mobile number must be ${rule.min}–${rule.max} digits`;
  }
  if (rule.pattern && !rule.pattern.test(digits)) return 'Enter a valid mobile number';
  return null;
};

/** Parse a user-typed amount ("1,500.50") into a number, or NaN */
export const parseAmount = (v: string | number): number => {
  if (typeof v === 'number') return v;
  const cleaned = v.replace(/[,\s₹]/g, '');
  if (cleaned === '') return NaN;
  return Number(cleaned);
};
