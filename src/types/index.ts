/* ------------------------------------------------------------------ *
 * Red Cups domain model.
 * These interfaces are the contract between the UI and the service
 * layer. A real backend should return the same shapes (or the service
 * layer should map its DTOs to them).
 * ------------------------------------------------------------------ */

export type Gender = 'Male' | 'Female' | 'Other';
export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Pending';
export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';
export type RegistrationStatus = 'Open' | 'Closed';
export type ThemeMode = 'light' | 'dark';

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: 'admin';
  avatarInitials: string;
  /** Mobile the admin can also sign in with */
  mobile?: string | null;
  /** Data partition: 'main' is real data; anything else (e.g. 'test') is a sandbox */
  workspace?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface EventItem {
  id: string;
  name: string;
  date: string; // ISO date (yyyy-mm-dd)
  venue: string;
  fee: number;
  description: string;
  /** Optional chief guest of the event (name, and title if any) */
  chiefGuest?: string;
  registrationStatus: RegistrationStatus;
  createdAt: string; // ISO datetime
  updatedAt: string;
}

export interface Guest {
  id: string;
  /** Human-friendly unique guest number, e.g. RCG-2026-001 */
  guestCode: string;
  /** Opaque random token encoded in the QR code – contains no personal data */
  verificationToken: string;
  fullName: string;
  countryCode: string; // e.g. "+91"
  mobile: string; // national number, digits only
  gender: Gender;
  eventId: string;
  registrationDate: string; // ISO date
  totalFee: number;
  /** Sum of all payment records – maintained by the payment service */
  amountPaid: number;
  /** totalFee - amountPaid – maintained by the service layer */
  pendingAmount: number;
  paymentStatus: PaymentStatus;
  /** Event-day attendance: ISO datetime of check-in, or null if not checked in */
  checkedInAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceFilter = '' | 'in' | 'out';

export interface Payment {
  id: string;
  transactionId: string;
  guestId: string;
  guestName: string;
  amount: number;
  method: PaymentMethod;
  paymentDate: string; // ISO date
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * A receipt is an immutable snapshot of a guest's account at the time it was
 * generated, so a receipt that was already shared never changes afterwards.
 */
export interface Receipt {
  id: string;
  receiptNo: string; // e.g. RC-2026-0001
  guestId: string;
  verificationToken: string;
  guestName: string;
  guestCode: string;
  countryCode: string;
  mobile: string;
  gender: Gender;
  eventId: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  registrationDate: string;
  totalFee: number;
  amountPaid: number;
  pendingAmount: number;
  paymentStatus: PaymentStatus;
  /** Latest payment included in this receipt, if any */
  paymentId: string | null;
  transactionId: string | null;
  paymentDate: string | null;
  paymentAmount: number | null;
  paymentMethod: PaymentMethod | null;
  generatedAt: string;
}

export interface AppSettings {
  organizationName: string;
  contactPhone: string;
  contactEmail: string;
  defaultCountryCode: string;
  receiptFooterNote: string;
  themeMode: ThemeMode;
}

/* ---------- Input DTOs (what forms send to services) ---------- */

export interface GuestInput {
  fullName: string;
  countryCode: string;
  mobile: string;
  gender: Gender | '';
  eventId: string;
  registrationDate: string;
  totalFee: number;
  /** Only used on create – recorded as the first installment */
  initialPayment?: number;
  initialPaymentMethod?: PaymentMethod;
}

export interface PaymentInput {
  guestId: string;
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  notes: string;
}

export type EventInput = Omit<EventItem, 'id' | 'createdAt' | 'updatedAt'>;

/* ---------- Derived / view models ---------- */

export interface DashboardStats {
  totalGuests: number;
  totalCollected: number;
  totalPending: number;
  totalRevenue: number;
  paidCount: number;
  partialCount: number;
  pendingCount: number;
  checkedInCount: number;
}

export interface DailyCollection {
  date: string;
  amount: number;
  count: number;
}

export interface EventRevenue {
  eventId: string;
  eventName: string;
  guests: number;
  expected: number;
  collected: number;
  pending: number;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/** Public QR verification result – only what door staff need (GET /verify/:token). */
export interface VerificationResult {
  guest: {
    fullName: string;
    guestCode: string;
    maskedMobile: string;
    paymentStatus: PaymentStatus;
    amountPaid: number;
    pendingAmount: number;
    checkedInAt: string | null;
  };
  event: { name: string; date: string; venue: string; chiefGuest?: string } | null;
  receipt: { receiptNo: string; generatedAt: string } | null;
}

export class ValidationError<T = Record<string, unknown>> extends Error {
  fields: FieldErrors<T>;
  constructor(message: string, fields: FieldErrors<T> = {}) {
    super(message);
    this.name = 'ValidationError';
    this.fields = fields;
  }
}
