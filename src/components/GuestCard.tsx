import { Phone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/constants';
import type { Guest } from '@/types';
import { formatCurrency, formatPhone, initials } from '@/utils/format';
import { CheckInButton } from './Attendance';
import { GuestActionsMenu } from './GuestActionsMenu';
import { StatusChip } from './StatusChip';

interface GuestCardProps {
  guest: Guest;
  eventName?: string;
  onDelete?: (guest: Guest) => void;
}

/** Mobile replacement for a guest table row. */
export function GuestCard({ guest, eventName, onDelete }: GuestCardProps) {
  const navigate = useNavigate();
  const open = () => navigate(ROUTES.guestDetails(guest.id));
  return (
    <article className="rc-guest-card">
      <div className="rc-guest-card__top">
        <button type="button" className="rc-guest-card__main" onClick={open} aria-label={`Open ${guest.fullName}`}>
          <span className={`rc-avatar rc-avatar--${guest.gender.toLowerCase()}`}>{initials(guest.fullName)}</span>
          <span className="rc-guest-card__id">
            <strong>{guest.fullName}</strong>
            <span>
              <Phone size={12} aria-hidden /> {formatPhone(guest.countryCode, guest.mobile)}
            </span>
            {eventName && <span className="rc-guest-card__event">{eventName}</span>}
          </span>
        </button>
        <GuestActionsMenu guest={guest} onDelete={onDelete} compact />
      </div>
      <div className="rc-guest-card__status">
        <StatusChip status={guest.paymentStatus} size="sm" />
        <CheckInButton guest={guest} />
      </div>
      <dl className="rc-guest-card__money" onClick={open}>
        <div>
          <dt>Price</dt>
          <dd>{formatCurrency(guest.totalFee)}</dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd className="rc-text-success">{formatCurrency(guest.amountPaid)}</dd>
        </div>
        <div>
          <dt>Pending</dt>
          <dd className={guest.pendingAmount > 0 ? 'rc-text-danger' : ''}>{formatCurrency(guest.pendingAmount)}</dd>
        </div>
      </dl>
    </article>
  );
}
