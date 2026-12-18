/* Aggregations for the dashboard and reports. Pure functions over the
 * loaded data; with a backend these become GET /reports/... endpoints. */
import type { DailyCollection, DashboardStats, EventItem, EventRevenue, Guest, Payment } from '@/types';
import { daysBetween, isWithin } from '@/utils/date';
import { round2, sumAmounts } from '@/utils/money';

export const computeStats = (guests: Guest[]): DashboardStats => ({
  totalGuests: guests.length,
  totalCollected: sumAmounts(guests.map((g) => g.amountPaid)),
  totalPending: sumAmounts(guests.map((g) => g.pendingAmount)),
  totalRevenue: sumAmounts(guests.map((g) => g.totalFee)),
  paidCount: guests.filter((g) => g.paymentStatus === 'Paid').length,
  partialCount: guests.filter((g) => g.paymentStatus === 'Partially Paid').length,
  pendingCount: guests.filter((g) => g.paymentStatus === 'Pending').length,
  checkedInCount: guests.filter((g) => !!g.checkedInAt).length,
});

export const dailyCollection = (payments: Payment[], from: string, to: string): DailyCollection[] => {
  const map = new Map<string, DailyCollection>(daysBetween(from, to).map((d) => [d, { date: d, amount: 0, count: 0 }]));
  payments.forEach((p) => {
    const day = map.get(p.paymentDate);
    if (day) {
      day.amount = round2(day.amount + p.amount);
      day.count += 1;
    }
  });
  return [...map.values()];
};

export const eventRevenue = (events: EventItem[], guests: Guest[]): EventRevenue[] =>
  events.map((e) => {
    const eg = guests.filter((g) => g.eventId === e.id);
    return {
      eventId: e.id,
      eventName: e.name,
      guests: eg.length,
      expected: sumAmounts(eg.map((g) => g.totalFee)),
      collected: sumAmounts(eg.map((g) => g.amountPaid)),
      pending: sumAmounts(eg.map((g) => g.pendingAmount)),
    };
  });

export const filterPaymentsByDate = (payments: Payment[], from?: string, to?: string) =>
  payments.filter((p) => isWithin(p.paymentDate, from, to));

export const filterGuestsByDate = (guests: Guest[], from?: string, to?: string) =>
  guests.filter((g) => isWithin(g.registrationDate, from, to));

export const reportService = { computeStats, dailyCollection, eventRevenue, filterPaymentsByDate, filterGuestsByDate };
