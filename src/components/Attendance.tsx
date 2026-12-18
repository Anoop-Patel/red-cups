import { Button, CircularProgress } from '@mui/material';
import { CircleCheck, CircleDashed, UserCheck } from 'lucide-react';
import { useAttendance } from '@/hooks/useAttendance';
import type { Guest } from '@/types';

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function AttendanceChip({ checkedInAt, withTime = false }: { checkedInAt: string | null; withTime?: boolean }) {
  return checkedInAt ? (
    <span className="rc-attendance rc-attendance--in" title={`Checked in ${dayTime(checkedInAt)}`}>
      <CircleCheck size={13} aria-hidden /> Checked in{withTime ? ` · ${dayTime(checkedInAt)}` : ''}
    </span>
  ) : (
    <span className="rc-attendance rc-attendance--out">
      <CircleDashed size={13} aria-hidden /> Not checked in
    </span>
  );
}

/** One-tap check-in; tapping a checked-in guest offers to undo. */
export function CheckInButton({ guest, fullWidth = false }: { guest: Guest; fullWidth?: boolean }) {
  const { checkIn, undoCheckIn, isBusy } = useAttendance();
  const busy = isBusy(guest.id);
  const done = !!guest.checkedInAt;
  return (
    <Button
      size="small"
      variant={done ? 'text' : 'outlined'}
      className={`rc-checkin-btn ${done ? 'rc-checkin-btn--done' : ''}`}
      fullWidth={fullWidth}
      disabled={busy}
      onClick={(e) => {
        e.stopPropagation();
        void (done ? undoCheckIn(guest) : checkIn(guest));
      }}
      startIcon={busy ? <CircularProgress size={14} color="inherit" /> : done ? <CircleCheck size={16} /> : <UserCheck size={16} />}
      aria-label={done ? `${guest.fullName} checked in at ${time(guest.checkedInAt!)}. Undo check-in` : `Check in ${guest.fullName}`}
    >
      {done ? `In · ${time(guest.checkedInAt!)}` : 'Check in'}
    </Button>
  );
}
