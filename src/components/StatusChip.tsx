import { CircleCheck, CircleAlert, Clock } from 'lucide-react';
import type { PaymentStatus } from '@/types';

const ICONS = { Paid: CircleCheck, 'Partially Paid': Clock, Pending: CircleAlert } as const;
const CLASS = { Paid: 'paid', 'Partially Paid': 'partial', Pending: 'pending' } as const;

/** Status is always shown as icon + text, never colour alone. */
export function StatusChip({ status, size = 'md' }: { status: PaymentStatus; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = ICONS[status];
  return (
    <span className={`rc-status rc-status--${CLASS[status]} rc-status--${size}`}>
      <Icon size={size === 'lg' ? 16 : 13} strokeWidth={2.4} aria-hidden />
      {status}
    </span>
  );
}
