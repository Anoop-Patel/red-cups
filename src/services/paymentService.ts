/* Payments (installments). Every write recalculates the guest's balance
 * so paid / pending / status can never drift from the payment history. */
import { APP_CONFIG } from '@/config/constants';
import { ValidationError, type FieldErrors, type Guest, type Payment, type PaymentInput, type Receipt } from '@/types';
import { nowISO } from '@/utils/date';
import { formatCurrency } from '@/utils/format';
import { sequenceId, uid } from '@/utils/id';
import { round2 } from '@/utils/money';
import { hasValidPrecision, isBlank, isValidAmount } from '@/utils/validation';
import { readGuests, readPayments, recalculateGuestBalance, totalPaidFor, writePayments } from './ledger';
import { generateReceiptSync } from './receiptService';
import { http, USE_API } from './http';
import { delay, nextSequence } from './storage';

export interface PaymentResult {
  payment: Payment;
  guest: Guest;
  receipt: Receipt | null;
}

/** Maximum amount that can still be accepted for a guest (optionally ignoring one payment being edited). */
export const maxPayableFor = (guest: Guest, payments: Payment[], editingPaymentId?: string): number =>
  Math.max(0, round2(guest.totalFee - totalPaidFor(guest.id, payments, editingPaymentId)));

export const validatePayment = (
  input: PaymentInput,
  guest: Guest | undefined,
  payments: Payment[],
  editingPaymentId?: string,
): FieldErrors<PaymentInput> => {
  const errors: FieldErrors<PaymentInput> = {};
  if (!guest) errors.guestId = 'Select a guest';
  if (!isValidAmount(input.amount)) errors.amount = 'Enter an amount greater than 0';
  else if (!hasValidPrecision(input.amount)) errors.amount = 'Use at most 2 decimal places';
  else if (guest) {
    const max = maxPayableFor(guest, payments, editingPaymentId);
    if (max <= 0 && !editingPaymentId) errors.amount = 'This guest has already paid in full';
    else if (round2(input.amount) > max) errors.amount = `Cannot exceed the pending amount of ${formatCurrency(max)}`;
  }
  if (isBlank(input.method)) errors.method = 'Select a payment method';
  if (isBlank(input.paymentDate)) errors.paymentDate = 'Payment date is required';
  if (input.notes && input.notes.length > 200) errors.notes = 'Keep notes under 200 characters';
  return errors;
};

/** Internal: create + persist a payment without latency (used by guest registration). */
export const createPaymentSync = (input: PaymentInput): Payment => {
  const guest = readGuests().find((g) => g.id === input.guestId);
  const payments = readPayments();
  const errors = validatePayment(input, guest, payments);
  if (Object.keys(errors).length) throw new ValidationError('Please fix the highlighted fields', errors);
  const now = nowISO();
  const payment: Payment = {
    id: uid('pay_'),
    transactionId: sequenceId('TXN', APP_CONFIG.idYear, nextSequence('txn'), 4),
    guestId: guest!.id,
    guestName: guest!.fullName,
    amount: round2(input.amount),
    method: input.method,
    paymentDate: input.paymentDate,
    notes: input.notes.trim(),
    createdAt: now,
    updatedAt: now,
  };
  writePayments([...payments, payment]);
  recalculateGuestBalance(guest!.id);
  return payment;
};

export const deletePaymentsForGuestSync = (guestId: string) =>
  writePayments(readPayments().filter((p) => p.guestId !== guestId));

const sortNewest = (a: Payment, b: Payment) =>
  (b.paymentDate + b.createdAt).localeCompare(a.paymentDate + a.createdAt);

const localPaymentService = {
  /** GET /payments */
  async list(): Promise<Payment[]> {
    return delay([...readPayments()].sort(sortNewest));
  },

  /** GET /guests/:id/payments */
  async listByGuest(guestId: string): Promise<Payment[]> {
    return delay(readPayments().filter((p) => p.guestId === guestId).sort(sortNewest));
  },

  /** POST /payments – records an installment and issues an updated receipt. */
  async create(input: PaymentInput): Promise<PaymentResult> {
    const payment = createPaymentSync(input);
    const receipt = generateReceiptSync(payment.guestId);
    const guest = readGuests().find((g) => g.id === payment.guestId)!;
    return delay({ payment, guest, receipt });
  },

  /** PUT /payments/:id – history is edited in place; guest balance is recalculated. */
  async update(id: string, input: PaymentInput): Promise<PaymentResult> {
    const payments = readPayments();
    const idx = payments.findIndex((p) => p.id === id);
    if (idx < 0) throw new Error('Payment record not found');
    const guestId = payments[idx].guestId; // a payment cannot be moved to another guest
    const guest = readGuests().find((g) => g.id === guestId);
    const errors = validatePayment({ ...input, guestId }, guest, payments, id);
    if (Object.keys(errors).length) throw new ValidationError('Please fix the highlighted fields', errors);
    payments[idx] = {
      ...payments[idx],
      amount: round2(input.amount),
      method: input.method,
      paymentDate: input.paymentDate,
      notes: input.notes.trim(),
      updatedAt: nowISO(),
    };
    writePayments(payments);
    const updated = recalculateGuestBalance(guestId)!;
    return delay({ payment: payments[idx], guest: updated, receipt: null });
  },

  /** DELETE /payments/:id */
  async remove(id: string): Promise<Guest | null> {
    const payments = readPayments();
    const target = payments.find((p) => p.id === id);
    if (!target) throw new Error('Payment record not found');
    writePayments(payments.filter((p) => p.id !== id));
    return delay(recalculateGuestBalance(target.guestId));
  },
};

const remotePaymentService: typeof localPaymentService = {
  list: () => http.get<Payment[]>('/payments'),
  listByGuest: (guestId) => http.get<Payment[]>(`/guests/${guestId}/payments`),
  create: (input) => http.post<PaymentResult>('/payments', input),
  update: (id, input) =>
    http.put<PaymentResult>(`/payments/${id}`, { amount: input.amount, method: input.method, paymentDate: input.paymentDate, notes: input.notes }),
  remove: async (id) => (await http.delete<{ guest: Guest | null }>(`/payments/${id}`)).guest,
};

export const paymentService = USE_API ? remotePaymentService : localPaymentService;
