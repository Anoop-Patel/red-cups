import type { Receipt } from '@/types';
import { formatCurrency, formatDate, formatDateTime, formatPhone } from '@/utils/format';
import { Logo } from './Logo';
import { QRCodeImage } from './QRCodeImage';
import { StatusChip } from './StatusChip';

interface ReceiptViewProps {
  receipt: Receipt;
  organizationName: string;
  footerNote?: string;
  outdated?: boolean;
}

/** On-screen receipt. Mirrors the A4 PDF layout and reflows to one column on phones. */
export function ReceiptView({ receipt, organizationName, footerNote, outdated }: ReceiptViewProps) {
  return (
    <article className="rc-receipt" aria-label={`Receipt ${receipt.receiptNo}`}>
      <header className="rc-receipt__head">
        <div className="rc-receipt__brand">
          <Logo compact inverted size={40} />
          <div>
            <strong>{organizationName}</strong>
            <span>Registration &amp; Payment Receipt</span>
          </div>
        </div>
        <div className="rc-receipt__no">
          <strong>{receipt.receiptNo}</strong>
          <span>{formatDateTime(receipt.generatedAt)}</span>
        </div>
      </header>

      {outdated && (
        <div className="rc-receipt__warning" role="note">
          This receipt is older than the guest&apos;s current balance. Sharing or downloading will issue an updated one.
        </div>
      )}

      <section className="rc-receipt__hero">
        <div className="rc-receipt__who">
          <StatusChip status={receipt.paymentStatus} size="lg" />
          <h2>{receipt.guestName}</h2>
          <dl className="rc-receipt__grid">
            <div>
              <dt>Guest ID</dt>
              <dd>{receipt.guestCode}</dd>
            </div>
            <div>
              <dt>Mobile</dt>
              <dd>{formatPhone(receipt.countryCode, receipt.mobile)}</dd>
            </div>
            <div>
              <dt>Gender</dt>
              <dd>{receipt.gender}</dd>
            </div>
            <div>
              <dt>Registered</dt>
              <dd>{formatDate(receipt.registrationDate)}</dd>
            </div>
          </dl>
        </div>
        <QRCodeImage token={receipt.verificationToken} size={168} label="Scan to verify at entry" />
      </section>

      <section className="rc-receipt__section">
        <h3>Event</h3>
        <dl className="rc-receipt__grid">
          <div className="rc-span-2">
            <dt>Event</dt>
            <dd>{receipt.eventName}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{formatDate(receipt.eventDate)}</dd>
          </div>
          <div className="rc-span-2">
            <dt>Venue</dt>
            <dd>{receipt.eventVenue || '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="rc-receipt__section">
        <h3>Payment summary</h3>
        <div className="rc-receipt__summary">
          <div>
            <span>Total event fee</span>
            <strong>{formatCurrency(receipt.totalFee)}</strong>
          </div>
          <div>
            <span>Amount paid</span>
            <strong className="rc-text-success">{formatCurrency(receipt.amountPaid)}</strong>
          </div>
          <div className="rc-receipt__summary-total">
            <span>Pending amount</span>
            <strong className={receipt.pendingAmount > 0 ? 'rc-text-danger' : ''}>
              {formatCurrency(receipt.pendingAmount)}
            </strong>
          </div>
        </div>
      </section>

      <section className="rc-receipt__section">
        <h3>Latest transaction</h3>
        {receipt.transactionId ? (
          <dl className="rc-receipt__grid rc-receipt__grid--4">
            <div>
              <dt>Transaction ID</dt>
              <dd className="rc-mono">{receipt.transactionId}</dd>
            </div>
            <div>
              <dt>Payment date</dt>
              <dd>{formatDate(receipt.paymentDate)}</dd>
            </div>
            <div>
              <dt>Method</dt>
              <dd>{receipt.paymentMethod}</dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd>{formatCurrency(receipt.paymentAmount ?? 0)}</dd>
            </div>
          </dl>
        ) : (
          <p className="rc-muted">No payment recorded yet.</p>
        )}
      </section>

      {footerNote && <footer className="rc-receipt__foot">{footerNote}</footer>}
    </article>
  );
}
