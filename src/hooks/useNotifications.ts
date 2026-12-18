import { useMemo } from 'react';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { addDays, todayISO } from '@/utils/date';
import { formatCurrency, formatDate } from '@/utils/format';
import { sumAmounts } from '@/utils/money';

export interface AppNotification {
  id: string;
  tone: 'info' | 'warning' | 'success';
  title: string;
  body: string;
  to: string;
}

/** Derived, actionable alerts – nothing here claims a WhatsApp message was delivered. */
export const useNotifications = (): AppNotification[] => {
  const { guests, events, payments } = useData();
  return useMemo(() => {
    const today = todayISO();
    const soon = addDays(today, 7);
    const out: AppNotification[] = [];

    events
      .filter((e) => e.date >= today && e.date <= soon)
      .forEach((e) => {
        const due = guests.filter((g) => g.eventId === e.id && g.pendingAmount > 0);
        if (due.length) {
          out.push({
            id: `due-${e.id}`,
            tone: 'warning',
            title: `${due.length} guest${due.length > 1 ? 's' : ''} with pending dues`,
            body: `${formatCurrency(sumAmounts(due.map((g) => g.pendingAmount)))} pending for ${e.name} on ${formatDate(e.date)}`,
            to: `${ROUTES.guests}?event=${e.id}&status=due`,
          });
        }
      });

    const todays = payments.filter((p) => p.paymentDate === today);
    if (todays.length) {
      out.push({
        id: 'today',
        tone: 'success',
        title: `${formatCurrency(sumAmounts(todays.map((p) => p.amount)))} collected today`,
        body: `${todays.length} payment${todays.length > 1 ? 's' : ''} recorded`,
        to: ROUTES.payments,
      });
    }

    events
      .filter((e) => e.date < today && e.registrationStatus === 'Open')
      .forEach((e) =>
        out.push({
          id: `close-${e.id}`,
          tone: 'info',
          title: 'Registrations still open',
          body: `${e.name} has ended. Close registrations?`,
          to: ROUTES.events,
        }),
      );
    return out;
  }, [guests, events, payments]);
};
