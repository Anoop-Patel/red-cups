/* Guests service. Registration optionally records the first installment
 * and always issues the guest's first receipt. */
import { APP_CONFIG } from '@/config/constants';
import { ValidationError, type FieldErrors, type Guest, type GuestInput, type Receipt } from '@/types';
import { nowISO, todayISO } from '@/utils/date';
import { sequenceId, uid, verificationToken } from '@/utils/id';
import { formatCurrency } from '@/utils/format';
import { round2 } from '@/utils/money';
import { digitsOnly, hasValidPrecision, isBlank, isValidAmount, validateMobile } from '@/utils/validation';
import { findEventSync } from './eventService';
import { readGuests, writeGuests, withBalance } from './ledger';
import { createPaymentSync, deletePaymentsForGuestSync } from './paymentService';
import { deleteReceiptsForGuestSync, generateReceiptSync } from './receiptService';
import { http, nullOn404, USE_API } from './http';
import { delay, nextSequence } from './storage';

export interface GuestCreateResult {
  guest: Guest;
  receipt: Receipt;
}

/**
 * Validates guest input. Exported so forms can show the same messages
 * inline that the service enforces on save.
 */
export const validateGuest = (
  input: GuestInput,
  opts: { existing?: Guest; guests?: Guest[] } = {},
): FieldErrors<GuestInput> => {
  const errors: FieldErrors<GuestInput> = {};
  const name = input.fullName.trim();
  if (!name) errors.fullName = 'Full name is required';
  else if (name.length < 2) errors.fullName = 'Name is too short';
  else if (name.length > 60) errors.fullName = 'Keep the name under 60 characters';
  else if (!/^[\p{L}\s.'-]+$/u.test(name)) errors.fullName = 'Use letters, spaces, dots and hyphens only';

  const mobileError = validateMobile(input.countryCode, input.mobile);
  if (mobileError) errors.mobile = mobileError;
  else if (digitsOnly(input.mobile)) {
    const digits = digitsOnly(input.mobile);
    const dup = (opts.guests ?? []).find(
      (g) =>
        g.id !== opts.existing?.id &&
        g.eventId === input.eventId &&
        g.countryCode === input.countryCode &&
        g.mobile === digits,
    );
    if (dup) errors.mobile = `Already registered for this event (${dup.fullName})`;
  }

  if (isBlank(input.gender)) errors.gender = 'Select a gender';
  if (isBlank(input.eventId)) errors.eventId = 'Select an event';
  if (isBlank(input.registrationDate)) errors.registrationDate = 'Registration date is required';

  if (!isValidAmount(input.totalFee)) errors.totalFee = 'Event fee must be a valid amount greater than 0';
  else if (!hasValidPrecision(input.totalFee)) errors.totalFee = 'Use at most 2 decimal places';
  else if (opts.existing && round2(input.totalFee) < opts.existing.amountPaid) {
    errors.totalFee = `Fee cannot be less than the amount already paid (${formatCurrency(opts.existing.amountPaid)})`;
  }

  if (!opts.existing) {
    const initial = input.initialPayment ?? 0;
    if (!Number.isFinite(initial) || initial < 0) errors.initialPayment = 'Enter a valid amount';
    else if (!hasValidPrecision(initial)) errors.initialPayment = 'Use at most 2 decimal places';
    else if (isValidAmount(input.totalFee) && round2(initial) > round2(input.totalFee)) {
      errors.initialPayment = 'Payment cannot exceed the total event fee';
    }
    if (initial > 0 && isBlank(input.initialPaymentMethod)) errors.initialPaymentMethod = 'Select a payment method';
  }
  return errors;
};

const assertValid = (errors: FieldErrors<GuestInput>) => {
  if (Object.keys(errors).length) throw new ValidationError('Please fix the highlighted fields', errors);
};

const localGuestService = {
  /** GET /guests */
  async list(): Promise<Guest[]> {
    return delay(
      readGuests()
        .map((g) => ({ ...g, checkedInAt: g.checkedInAt ?? null }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },

  /** GET /guests/:id */
  async getById(id: string): Promise<Guest | null> {
    return delay(readGuests().find((g) => g.id === id) ?? null);
  },

  /** POST /guests – creates the guest, the optional first payment and the first receipt. */
  async create(input: GuestInput): Promise<GuestCreateResult> {
    const guests = readGuests();
    assertValid(validateGuest(input, { guests }));
    const event = findEventSync(input.eventId);
    if (!event) throw new ValidationError('Selected event no longer exists', { eventId: 'Select an event' });
    if (event.registrationStatus === 'Closed') {
      throw new ValidationError('Registrations are closed for this event', { eventId: 'Registrations are closed' });
    }
    const now = nowISO();
    const base: Guest = {
      id: uid('gst_'),
      guestCode: sequenceId('RCG', APP_CONFIG.idYear, nextSequence('guest')),
      verificationToken: verificationToken(),
      fullName: input.fullName.trim().replace(/\s+/g, ' '),
      countryCode: input.countryCode,
      mobile: digitsOnly(input.mobile),
      gender: input.gender as Guest['gender'],
      eventId: input.eventId,
      registrationDate: input.registrationDate || todayISO(),
      totalFee: 0,
      amountPaid: 0,
      pendingAmount: 0,
      paymentStatus: 'Pending',
      checkedInAt: null,
      createdAt: now,
      updatedAt: now,
    };
    writeGuests([...guests, withBalance(base, input.totalFee, 0)]);

    if ((input.initialPayment ?? 0) > 0) {
      createPaymentSync({
        guestId: base.id,
        amount: input.initialPayment!,
        method: input.initialPaymentMethod ?? 'Cash',
        paymentDate: base.registrationDate,
        notes: 'Initial payment at registration',
      });
    }
    const receipt = generateReceiptSync(base.id);
    const guest = readGuests().find((g) => g.id === base.id)!;
    return delay({ guest, receipt });
  },

  /** PUT /guests/:id – payments are managed separately and are not changed here. */
  async update(id: string, input: GuestInput): Promise<Guest> {
    const guests = readGuests();
    const idx = guests.findIndex((g) => g.id === id);
    if (idx < 0) throw new Error('Guest not found');
    const existing = guests[idx];
    assertValid(validateGuest(input, { existing, guests }));
    if (input.eventId !== existing.eventId) {
      const event = findEventSync(input.eventId);
      if (!event) throw new ValidationError('Selected event no longer exists', { eventId: 'Select an event' });
      if (event.registrationStatus === 'Closed') {
        throw new ValidationError('Registrations are closed for that event', { eventId: 'Registrations are closed' });
      }
    }
    const updated: Guest = withBalance(
      {
        ...existing,
        fullName: input.fullName.trim().replace(/\s+/g, ' '),
        countryCode: input.countryCode,
        mobile: digitsOnly(input.mobile),
        gender: input.gender as Guest['gender'],
        eventId: input.eventId,
        registrationDate: input.registrationDate,
      },
      input.totalFee,
      existing.amountPaid,
    );
    guests[idx] = updated;
    writeGuests(guests);
    return delay(updated);
  },

  /**
   * Event-day attendance.
   * POST /guests/:id/check-in  (checkedIn = true)
   * DELETE /guests/:id/check-in (checkedIn = false, to undo a mistake)
   */
  async setAttendance(id: string, checkedIn: boolean): Promise<Guest> {
    const guests = readGuests();
    const idx = guests.findIndex((g) => g.id === id);
    if (idx < 0) throw new Error('Guest not found');
    if (checkedIn && guests[idx].checkedInAt) throw new Error(`${guests[idx].fullName} is already checked in`);
    const now = nowISO();
    guests[idx] = { ...guests[idx], checkedInAt: checkedIn ? now : null, updatedAt: now };
    writeGuests(guests);
    return delay(guests[idx]);
  },

  /** DELETE /guests/:id – also removes the guest's payments and receipts. */
  async remove(id: string): Promise<void> {
    const guests = readGuests();
    if (!guests.some((g) => g.id === id)) throw new Error('Guest not found');
    writeGuests(guests.filter((g) => g.id !== id));
    deletePaymentsForGuestSync(id);
    deleteReceiptsForGuestSync(id);
    return delay(undefined);
  },
};

/** Same contract, backed by the Red Cups API. */
const remoteGuestService: typeof localGuestService = {
  list: () => http.get<Guest[]>('/guests'),
  getById: (id) => nullOn404(http.get<Guest>(`/guests/${id}`)),
  create: (input) => http.post<GuestCreateResult>('/guests', { ...input, initialPayment: input.initialPayment ?? 0 }),
  update: (id, input) => http.put<Guest>(`/guests/${id}`, input),
  setAttendance: (id, checkedIn) =>
    checkedIn ? http.post<Guest>(`/guests/${id}/check-in`) : http.delete<Guest>(`/guests/${id}/check-in`),
  remove: (id) => http.delete<void>(`/guests/${id}`),
};

export const guestService = USE_API ? remoteGuestService : localGuestService;
