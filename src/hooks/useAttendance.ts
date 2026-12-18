import { useCallback, useState } from 'react';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { guestService } from '@/services/guestService';
import type { Guest } from '@/types';
import { formatCurrency } from '@/utils/format';

/** Check guests in/out. Warns before admitting a guest who still owes money. */
export const useAttendance = () => {
  const { refresh } = useData();
  const { confirm, toast } = useFeedback();
  const [busyId, setBusyId] = useState<string | null>(null);

  const checkIn = useCallback(
    async (guest: Guest) => {
      if (guest.pendingAmount > 0) {
        const ok = await confirm({
          title: `Check in ${guest.fullName}?`,
          message: `${guest.fullName} still has ${formatCurrency(guest.pendingAmount)} pending. Collect the balance first, or check them in anyway.`,
          confirmLabel: 'Check in anyway',
        });
        if (!ok) return;
      }
      setBusyId(guest.id);
      try {
        await guestService.setAttendance(guest.id, true);
        await refresh();
        toast(`${guest.fullName} checked in`);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not check in', 'error');
      } finally {
        setBusyId(null);
      }
    },
    [confirm, refresh, toast],
  );

  const undoCheckIn = useCallback(
    async (guest: Guest) => {
      const ok = await confirm({
        title: 'Undo check-in?',
        message: `${guest.fullName} will be marked as not checked in.`,
        confirmLabel: 'Undo check-in',
      });
      if (!ok) return;
      setBusyId(guest.id);
      try {
        await guestService.setAttendance(guest.id, false);
        await refresh();
        toast('Check-in undone');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not update attendance', 'error');
      } finally {
        setBusyId(null);
      }
    },
    [confirm, refresh, toast],
  );

  return { checkIn, undoCheckIn, isBusy: (id: string) => busyId === id };
};
