/* Public receipt verification (target of the QR code).
 * Uses receiptService.verify(token) – swap for GET /verify/:token later.
 * Shows only what door staff need; the phone number is masked. */
import { CircularProgress } from '@mui/material';
import { ShieldCheck, ShieldX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AttendanceChip } from '@/components/Attendance';
import { Logo } from '@/components/Logo';
import { StatusChip } from '@/components/StatusChip';
import { eventService } from '@/services/eventService';
import { receiptService } from '@/services/receiptService';
import type { EventItem, Guest, Receipt } from '@/types';
import { formatCurrency, formatDate, maskPhone } from '@/utils/format';

type State =
  | { kind: 'loading' }
  | { kind: 'invalid' }
  | { kind: 'error'; message: string }
  | { kind: 'valid'; guest: Guest; receipt: Receipt | null; event: EventItem | null };

export default function VerifyPage() {
  const { token = '' } = useParams();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await receiptService.verify(token);
        if (!alive) return;
        if (!res) return setState({ kind: 'invalid' });
        const event = await eventService.getById(res.guest.eventId);
        if (alive) setState({ kind: 'valid', ...res, event });
      } catch (err) {
        if (alive) setState({ kind: 'error', message: err instanceof Error ? err.message : 'Verification failed' });
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  return (
    <div className="rc-verify">
      <div className="rc-verify__card">
        <div className="rc-verify__brand">
          <Logo size={36} />
          <span>Receipt verification</span>
        </div>

        {state.kind === 'loading' && (
          <div className="rc-verify__center">
            <CircularProgress />
            <p>Verifying…</p>
          </div>
        )}

        {(state.kind === 'invalid' || state.kind === 'error') && (
          <div className="rc-verify__result rc-verify__result--bad">
            <ShieldX size={48} />
            <h1>Not verified</h1>
            <p>{state.kind === 'error' ? state.message : 'This QR code does not match any registration. Please contact the organisers.'}</p>
          </div>
        )}

        {state.kind === 'valid' && (
          <>
            <div className={`rc-verify__result ${state.guest.paymentStatus === 'Paid' ? 'rc-verify__result--ok' : 'rc-verify__result--warn'}`}>
              <ShieldCheck size={48} />
              <h1>Registration verified</h1>
              <StatusChip status={state.guest.paymentStatus} size="lg" />
            </div>
            <dl className="rc-verify__list">
              <div><dt>Guest</dt><dd>{state.guest.fullName}</dd></div>
              <div><dt>Guest ID</dt><dd className="rc-mono">{state.guest.guestCode}</dd></div>
              <div><dt>Mobile</dt><dd>{maskPhone(state.guest.countryCode, state.guest.mobile)}</dd></div>
              <div><dt>Event</dt><dd>{state.event?.name ?? '—'}</dd></div>
              {state.event && <div><dt>Event date</dt><dd>{formatDate(state.event.date)}</dd></div>}
              <div><dt>Paid</dt><dd>{formatCurrency(state.guest.amountPaid)}</dd></div>
              <div>
                <dt>Pending</dt>
                <dd className={state.guest.pendingAmount > 0 ? 'rc-text-danger' : 'rc-text-success'}>{formatCurrency(state.guest.pendingAmount)}</dd>
              </div>
              <div><dt>Attendance</dt><dd><AttendanceChip checkedInAt={state.guest.checkedInAt ?? null} withTime /></dd></div>
              {state.receipt && <div><dt>Latest receipt</dt><dd className="rc-mono">{state.receipt.receiptNo}</dd></div>}
            </dl>
            {state.guest.pendingAmount > 0 && (
              <p className="rc-verify__note">Balance due at entry: {formatCurrency(state.guest.pendingAmount)}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
