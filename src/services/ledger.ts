/* Shared balance logic used by guestService and paymentService.
 * On a real backend this lives server-side (inside the same DB
 * transaction as the payment write). */
import { STORAGE_KEYS } from '@/config/constants';
import type { Guest, Payment } from '@/types';
import { nowISO } from '@/utils/date';
import { calcPaymentStatus, calcPending, round2, sumAmounts } from '@/utils/money';
import { mockDb } from './storage';

export const readGuests = () => mockDb.read<Guest[]>(STORAGE_KEYS.guests, []);
export const writeGuests = (g: Guest[]) => mockDb.write(STORAGE_KEYS.guests, g);
export const readPayments = () => mockDb.read<Payment[]>(STORAGE_KEYS.payments, []);
export const writePayments = (p: Payment[]) => mockDb.write(STORAGE_KEYS.payments, p);

export const totalPaidFor = (guestId: string, payments: Payment[], excludePaymentId?: string): number =>
  sumAmounts(payments.filter((p) => p.guestId === guestId && p.id !== excludePaymentId).map((p) => p.amount));

/** Apply fee + paid totals to a guest record (pure). */
export const withBalance = (guest: Guest, totalFee: number, amountPaid: number): Guest => ({
  ...guest,
  totalFee: round2(totalFee),
  amountPaid: round2(amountPaid),
  pendingAmount: calcPending(totalFee, amountPaid),
  paymentStatus: calcPaymentStatus(totalFee, amountPaid),
  updatedAt: nowISO(),
});

/** Recompute a guest's paid / pending / status from their payment history and persist it. */
export const recalculateGuestBalance = (guestId: string): Guest | null => {
  const guests = readGuests();
  const idx = guests.findIndex((g) => g.id === guestId);
  if (idx < 0) return null;
  const paid = totalPaidFor(guestId, readPayments());
  guests[idx] = withBalance(guests[idx], guests[idx].totalFee, paid);
  writeGuests(guests);
  return guests[idx];
};
