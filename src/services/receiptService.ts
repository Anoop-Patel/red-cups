/* Receipts are immutable snapshots of a guest's account.
 * A new receipt is generated on registration, on every new payment, and
 * on demand whenever the latest receipt no longer matches the account. */
import { APP_CONFIG, STORAGE_KEYS } from '@/config/constants';
import type { Guest, Payment, Receipt } from '@/types';
import { nowISO } from '@/utils/date';
import { sequenceId, uid } from '@/utils/id';
import { readGuests, readPayments } from './ledger';
import { findEventSync } from './eventService';
import { delay, mockDb, nextSequence } from './storage';

const readReceipts = () => mockDb.read<Receipt[]>(STORAGE_KEYS.receipts, []);
const writeReceipts = (r: Receipt[]) => mockDb.write(STORAGE_KEYS.receipts, r);

const byNewest = (a: Receipt, b: Receipt) => b.generatedAt.localeCompare(a.generatedAt);

const latestPaymentFor = (guestId: string): Payment | null =>
  readPayments()
    .filter((p) => p.guestId === guestId)
    .sort((a, b) => (b.paymentDate + b.createdAt).localeCompare(a.paymentDate + a.createdAt))[0] ?? null;

/** True when the receipt no longer reflects the guest's current account. */
export const isReceiptOutdated = (receipt: Receipt, guest: Guest, latestPayment?: Payment | null): boolean =>
  receipt.totalFee !== guest.totalFee ||
  receipt.amountPaid !== guest.amountPaid ||
  receipt.guestName !== guest.fullName ||
  receipt.mobile !== guest.mobile ||
  receipt.countryCode !== guest.countryCode ||
  receipt.gender !== guest.gender ||
  receipt.eventId !== guest.eventId ||
  (latestPayment !== undefined && receipt.paymentId !== (latestPayment?.id ?? null));

const buildSnapshot = (guest: Guest): Receipt => {
  const event = findEventSync(guest.eventId);
  const last = latestPaymentFor(guest.id);
  return {
    id: uid('rcp_'),
    receiptNo: sequenceId('RC', APP_CONFIG.idYear, nextSequence('receipt'), 4),
    guestId: guest.id,
    verificationToken: guest.verificationToken,
    guestName: guest.fullName,
    guestCode: guest.guestCode,
    countryCode: guest.countryCode,
    mobile: guest.mobile,
    gender: guest.gender,
    eventId: guest.eventId,
    eventName: event?.name ?? 'Event',
    eventDate: event?.date ?? '',
    eventVenue: event?.venue ?? '',
    registrationDate: guest.registrationDate,
    totalFee: guest.totalFee,
    amountPaid: guest.amountPaid,
    pendingAmount: guest.pendingAmount,
    paymentStatus: guest.paymentStatus,
    paymentId: last?.id ?? null,
    transactionId: last?.transactionId ?? null,
    paymentDate: last?.paymentDate ?? null,
    paymentAmount: last?.amount ?? null,
    paymentMethod: last?.method ?? null,
    generatedAt: nowISO(),
  };
};

/** Internal: create + persist a receipt synchronously (used inside other services). */
export const generateReceiptSync = (guestId: string): Receipt => {
  const guest = readGuests().find((g) => g.id === guestId);
  if (!guest) throw new Error('Guest not found');
  const receipt = buildSnapshot(guest);
  writeReceipts([...readReceipts(), receipt]);
  return receipt;
};

export const deleteReceiptsForGuestSync = (guestId: string) =>
  writeReceipts(readReceipts().filter((r) => r.guestId !== guestId));

export const receiptService = {
  /** GET /receipts */
  async list(): Promise<Receipt[]> {
    return delay([...readReceipts()].sort(byNewest));
  },

  /** GET /receipts/:id */
  async getById(id: string): Promise<Receipt | null> {
    return delay(readReceipts().find((r) => r.id === id) ?? null);
  },

  /** GET /guests/:id/receipts */
  async listByGuest(guestId: string): Promise<Receipt[]> {
    return delay(readReceipts().filter((r) => r.guestId === guestId).sort(byNewest));
  },

  /** POST /guests/:id/receipts */
  async generate(guestId: string): Promise<Receipt> {
    return delay(generateReceiptSync(guestId));
  },

  /**
   * Returns the guest's latest receipt if it is still accurate, otherwise
   * generates a fresh one. Use before sharing or downloading.
   */
  async ensureCurrent(guestId: string): Promise<Receipt> {
    const guest = readGuests().find((g) => g.id === guestId);
    if (!guest) throw new Error('Guest not found');
    const latest = readReceipts().filter((r) => r.guestId === guestId).sort(byNewest)[0];
    if (latest && !isReceiptOutdated(latest, guest, latestPaymentFor(guestId))) return delay(latest, 60);
    return delay(generateReceiptSync(guestId));
  },

  /** Public: GET /verify/:token – resolves a QR verification token. */
  async verify(token: string): Promise<{ guest: Guest; receipt: Receipt | null } | null> {
    const guest = readGuests().find((g) => g.verificationToken === token.trim().toUpperCase());
    if (!guest) return delay(null);
    const receipt = readReceipts().filter((r) => r.guestId === guest.id).sort(byNewest)[0] ?? null;
    return delay({ guest, receipt });
  },
};
