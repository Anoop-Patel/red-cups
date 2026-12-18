import type { PaymentStatus } from '@/types';
import { percent } from '@/utils/money';

interface StatusBarProps {
  counts: Record<PaymentStatus, number>;
}

const ORDER: { status: PaymentStatus; cls: string }[] = [
  { status: 'Paid', cls: 'paid' },
  { status: 'Partially Paid', cls: 'partial' },
  { status: 'Pending', cls: 'pending' },
];

/** Part-to-whole bar for payment status, with a labelled legend (never colour alone). */
export function StatusBar({ counts }: StatusBarProps) {
  const total = ORDER.reduce((s, o) => s + counts[o.status], 0);
  return (
    <div className="rc-statusbar">
      <div className="rc-statusbar__track" role="img" aria-label={ORDER.map((o) => `${o.status}: ${counts[o.status]}`).join(', ')}>
        {total === 0 ? (
          <span className="rc-statusbar__empty" />
        ) : (
          ORDER.filter((o) => counts[o.status] > 0).map((o) => (
            <span
              key={o.status}
              className={`rc-statusbar__seg rc-statusbar__seg--${o.cls}`}
              style={{ flexGrow: counts[o.status] }}
              title={`${o.status}: ${counts[o.status]} (${percent(counts[o.status], total)}%)`}
            />
          ))
        )}
      </div>
      <ul className="rc-statusbar__legend">
        {ORDER.map((o) => (
          <li key={o.status}>
            <span className={`rc-dot rc-dot--${o.cls}`} aria-hidden />
            <span className="rc-statusbar__name">{o.status}</span>
            <strong>{counts[o.status]}</strong>
            <span className="rc-statusbar__pct">{percent(counts[o.status], total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
