import type { PaymentStatus } from '@/types';

/** Round to 2 decimals without floating point drift (e.g. 0.1 + 0.2). */
export const round2 = (n: number): number => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const sumAmounts = (values: number[]): number => round2(values.reduce((acc, v) => acc + (Number(v) || 0), 0));

export const calcPending = (totalFee: number, amountPaid: number): number =>
  Math.max(0, round2(totalFee - amountPaid));

export const calcPaymentStatus = (totalFee: number, amountPaid: number): PaymentStatus => {
  if (amountPaid <= 0) return 'Pending';
  if (round2(amountPaid) >= round2(totalFee)) return 'Paid';
  return 'Partially Paid';
};

export const percent = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 100) : 0);
