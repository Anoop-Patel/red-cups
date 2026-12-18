/* Realistic demo data. Dates are relative to "today" so the dashboard
 * and daily-collection chart always have recent activity. */
import { APP_CONFIG } from '@/config/constants';
import type { EventItem, Gender, Guest, Payment, PaymentMethod, Receipt } from '@/types';
import { addDays, todayISO } from '@/utils/date';
import { sequenceId } from '@/utils/id';
import { calcPaymentStatus, calcPending, round2 } from '@/utils/money';

interface SeedGuest {
  name: string;
  gender: Gender;
  mobile: string;
  event: number;
  regOffset: number; // days before today
  /** installments: [amount, daysBeforeToday, method] */
  pays: [number, number, PaymentMethod][];
  feeOverride?: number;
}

const EVENTS: { name: string; offset: number; venue: string; fee: number; description: string; open: boolean }[] = [
  {
    name: 'Red Cups New Year Bash 2027',
    offset: 13,
    venue: 'The Grand Terrace, Bandra West, Mumbai',
    fee: 2500,
    description: 'Countdown party with live DJ, dinner buffet and midnight fireworks view.',
    open: true,
  },
  {
    name: 'Red Cups Winter Social',
    offset: 4,
    venue: 'Olive Courtyard, Koramangala, Bengaluru',
    fee: 1500,
    description: 'An evening of games, acoustic music and winter cocktails.',
    open: true,
  },
  {
    name: 'Red Cups Holi Fest 2027',
    offset: 85,
    venue: 'Riverside Lawns, Pune',
    fee: 1200,
    description: 'Organic colours, dhol, thandai and street food stalls.',
    open: true,
  },
  {
    name: 'Red Cups Diwali Night 2026',
    offset: -55,
    venue: 'Lotus Banquets, Andheri East, Mumbai',
    fee: 2000,
    description: 'Festive dinner, cultural performances and diya decoration.',
    open: false,
  },
];

const GUESTS: SeedGuest[] = [
  { name: 'Rahul Sharma', gender: 'Male', mobile: '9876543210', event: 0, regOffset: 1, pays: [[1000, 1, 'UPI']] },
  { name: 'Priya Iyer', gender: 'Female', mobile: '9820012345', event: 0, regOffset: 12, pays: [[1500, 12, 'UPI'], [1000, 3, 'Cash']] },
  { name: 'Arjun Mehta', gender: 'Male', mobile: '9811122233', event: 0, regOffset: 11, pays: [[2500, 11, 'Bank Transfer']] },
  { name: 'Sneha Kulkarni', gender: 'Female', mobile: '9922334455', event: 0, regOffset: 10, pays: [] },
  { name: 'Vikram Singh', gender: 'Male', mobile: '9765432109', event: 0, regOffset: 9, pays: [[500, 9, 'Cash'], [500, 5, 'Cash'], [500, 2, 'UPI']] },
  { name: 'Ananya Reddy', gender: 'Female', mobile: '9848012345', event: 0, regOffset: 8, pays: [[2500, 8, 'UPI']] },
  { name: 'Kabir Khan', gender: 'Male', mobile: '9890123456', event: 0, regOffset: 7, pays: [[1200, 7, 'UPI']] },
  { name: 'Aisha Patel', gender: 'Female', mobile: '9712345678', event: 0, regOffset: 6, pays: [] },
  { name: 'Sam Fernandes', gender: 'Other', mobile: '9833445566', event: 0, regOffset: 4, pays: [[2500, 4, 'Cash']] },
  { name: 'Rohan Das', gender: 'Male', mobile: '9830098300', event: 0, regOffset: 0, pays: [[800, 0, 'UPI']] },
  { name: 'Meera Nair', gender: 'Female', mobile: '9447012345', event: 1, regOffset: 14, pays: [[1500, 14, 'UPI']] },
  { name: 'Aditya Joshi', gender: 'Male', mobile: '9561234567', event: 1, regOffset: 13, pays: [[750, 13, 'Cash'], [750, 6, 'UPI']] },
  { name: 'Kavya Menon', gender: 'Female', mobile: '9895098950', event: 1, regOffset: 10, pays: [[500, 10, 'UPI']] },
  { name: 'Ishaan Gupta', gender: 'Male', mobile: '9810198101', event: 1, regOffset: 8, pays: [] },
  { name: 'Riya Banerjee', gender: 'Female', mobile: '9831112223', event: 1, regOffset: 5, pays: [[1500, 5, 'Bank Transfer']] },
  { name: 'Alex Thomas', gender: 'Other', mobile: '9746012345', event: 1, regOffset: 3, pays: [[1000, 3, 'UPI']] },
  { name: 'Neha Agarwal', gender: 'Female', mobile: '9829012345', event: 2, regOffset: 6, pays: [[600, 6, 'UPI']] },
  { name: 'Karan Malhotra', gender: 'Male', mobile: '9915012345', event: 2, regOffset: 4, pays: [] },
  { name: 'Pooja Desai', gender: 'Female', mobile: '9825012345', event: 2, regOffset: 2, pays: [[1200, 2, 'Cash']] },
  { name: 'Siddharth Rao', gender: 'Male', mobile: '9900112233', event: 2, regOffset: 1, pays: [[400, 1, 'UPI']] },
  { name: 'Tanvi Shah', gender: 'Female', mobile: '9898012345', event: 3, regOffset: 75, pays: [[2000, 75, 'UPI']] },
  { name: 'Manish Yadav', gender: 'Male', mobile: '9415012345', event: 3, regOffset: 72, pays: [[1000, 72, 'Cash'], [1000, 60, 'Cash']] },
  { name: 'Divya Pillai', gender: 'Female', mobile: '9495012345', event: 3, regOffset: 70, pays: [[1500, 70, 'UPI']] },
  { name: 'Harsh Vardhan', gender: 'Male', mobile: '9958012345', event: 3, regOffset: 68, pays: [[2000, 68, 'Bank Transfer']], feeOverride: 2000 },
];

/** Deterministic, opaque tokens for seed data (real ones use crypto). */
const seedToken = (i: number): string => {
  let h = 2166136261 ^ (i * 7919);
  let out = '';
  for (let k = 0; k < 24; k += 1) {
    h = Math.imul(h ^ (h >>> 13), 16777619) >>> 0;
    out += (h % 16).toString(16);
  }
  return out.toUpperCase();
};

export const buildSeedData = () => {
  const today = todayISO();
  const year = APP_CONFIG.idYear;
  const stamp = (iso: string, hour = 11) => `${iso}T${String(hour).padStart(2, '0')}:30:00.000Z`;

  const events: EventItem[] = EVENTS.map((e, i) => ({
    id: `evt_seed_${i + 1}`,
    name: e.name,
    date: addDays(today, e.offset),
    venue: e.venue,
    fee: e.fee,
    description: e.description,
    registrationStatus: e.open ? 'Open' : 'Closed',
    createdAt: stamp(addDays(today, -90)),
    updatedAt: stamp(addDays(today, -90)),
  }));

  const guests: Guest[] = [];
  const payments: Payment[] = [];
  const receipts: Receipt[] = [];
  let txn = 0;
  let rcpt = 0;

  GUESTS.forEach((g, i) => {
    const event = events[g.event];
    const fee = g.feeOverride ?? event.fee;
    const regDate = addDays(today, -g.regOffset);
    const id = `gst_seed_${i + 1}`;
    const guestPayments: Payment[] = g.pays.map(([amount, off, method], k) => {
      txn += 1;
      const date = addDays(today, -off);
      return {
        id: `pay_seed_${txn}`,
        transactionId: sequenceId('TXN', year, txn, 4),
        guestId: id,
        guestName: g.name,
        amount,
        method,
        paymentDate: date,
        notes: k === 0 ? 'Initial payment at registration' : `Installment ${k + 1}`,
        createdAt: stamp(date, 10 + k),
        updatedAt: stamp(date, 10 + k),
      };
    });
    const paid = round2(guestPayments.reduce((s, p) => s + p.amount, 0));
    const guest: Guest = {
      id,
      guestCode: sequenceId('RCG', year, i + 1),
      verificationToken: seedToken(i + 1),
      fullName: g.name,
      countryCode: '+91',
      mobile: g.mobile,
      gender: g.gender,
      eventId: event.id,
      registrationDate: regDate,
      totalFee: fee,
      amountPaid: paid,
      pendingAmount: calcPending(fee, paid),
      paymentStatus: calcPaymentStatus(fee, paid),
      // Past event: most guests attended
      checkedInAt: event.date < today && i % 4 !== 3 ? stamp(event.date, 14 + (i % 4)) : null,
      createdAt: stamp(regDate, 9),
      updatedAt: stamp(guestPayments.at(-1)?.paymentDate ?? regDate, 12),
    };
    guests.push(guest);
    payments.push(...guestPayments);

    // One receipt reflecting the guest's current state
    rcpt += 1;
    const last = guestPayments.at(-1) ?? null;
    receipts.push({
      id: `rcp_seed_${rcpt}`,
      receiptNo: sequenceId('RC', year, rcpt, 4),
      guestId: guest.id,
      verificationToken: guest.verificationToken,
      guestName: guest.fullName,
      guestCode: guest.guestCode,
      countryCode: guest.countryCode,
      mobile: guest.mobile,
      gender: guest.gender,
      eventId: event.id,
      eventName: event.name,
      eventDate: event.date,
      eventVenue: event.venue,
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
      generatedAt: guest.updatedAt,
    });
  });

  return { events, guests, payments, receipts, counters: { guest: GUESTS.length, receipt: rcpt, txn } };
};
