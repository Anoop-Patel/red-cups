import { Alert, Button, IconButton, LinearProgress, Tooltip } from '@mui/material';
import { CalendarDays, MapPin, MessageCircle, Pencil, Phone, RefreshCw, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AttendanceChip, CheckInButton } from '@/components/Attendance';
import { PageHeader } from '@/components/PageHeader';
import { QRCodeImage } from '@/components/QRCodeImage';
import { ReceiptActions } from '@/components/ReceiptActions';
import { EmptyState, LoadingState } from '@/components/States';
import { StatusChip } from '@/components/StatusChip';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { usePaymentFlow } from '@/context/PaymentFlowContext';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { useResponsive } from '@/hooks/useResponsive';
import { guestService } from '@/services/guestService';
import { paymentService } from '@/services/paymentService';
import { isReceiptOutdated, receiptService } from '@/services/receiptService';
import type { Payment } from '@/types';
import { formatCurrency, formatDate, formatDateTime, formatPhone, initials } from '@/utils/format';
import { percent } from '@/utils/money';

export default function GuestDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { guestById, eventById, payments, receipts, loading, refresh } = useData();
  const { openPayment, openEditPayment } = usePaymentFlow();
  const { confirm, toast } = useFeedback();
  const { shareWhatsApp, isBusy } = useReceiptActions();
  const { isMobile } = useResponsive();
  const [justCreated, setJustCreated] = useState(() => !!(location.state as { justCreated?: boolean } | null)?.justCreated);
  const [regenerating, setRegenerating] = useState(false);

  const guest = guestById.get(id);
  const event = guest ? eventById.get(guest.eventId) : undefined;
  const history = useMemo(() => payments.filter((p) => p.guestId === id), [payments, id]);
  const guestReceipts = useMemo(() => receipts.filter((r) => r.guestId === id), [receipts, id]);
  const latestReceipt = guestReceipts[0];
  const outdated = !!(guest && latestReceipt && isReceiptOutdated(latestReceipt, guest, history[0] ?? null));

  if (loading) return <LoadingState variant="page" rows={3} />;
  if (!guest) {
    return (
      <EmptyState
        title="Guest not found"
        message="This guest may have been deleted."
        action={<Button variant="contained" onClick={() => navigate(ROUTES.guests)}>Back to guests</Button>}
      />
    );
  }

  const deleteGuest = async () => {
    const ok = await confirm({
      title: `Delete ${guest.fullName}?`,
      message: 'This permanently removes the guest along with their payment history and receipts.',
      confirmLabel: 'Delete guest',
      destructive: true,
    });
    if (!ok) return;
    try {
      await guestService.remove(guest.id);
      await refresh();
      toast(`${guest.fullName} deleted`);
      navigate(ROUTES.guests, { replace: true });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete guest', 'error');
    }
  };

  const deletePayment = async (p: Payment) => {
    const ok = await confirm({
      title: 'Delete this payment?',
      message: (
        <>
          {formatCurrency(p.amount)} via {p.method} on {formatDate(p.paymentDate)} (<span className="rc-mono">{p.transactionId}</span>) will be
          removed and the balance recalculated. Use this only for incorrect entries.
        </>
      ),
      confirmLabel: 'Delete payment',
      destructive: true,
    });
    if (!ok) return;
    try {
      await paymentService.remove(p.id);
      await refresh();
      toast('Payment deleted. Balance recalculated.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete payment', 'error');
    }
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      const r = await receiptService.generate(guest.id);
      await refresh();
      toast(`Updated receipt ${r.receiptNo} generated`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not generate receipt', 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const paidPct = percent(guest.amountPaid, guest.totalFee);

  return (
    <div className="rc-details">
      <PageHeader
        title={guest.fullName}
        subtitle={`${guest.guestCode} · Registered ${formatDate(guest.registrationDate)}`}
        backTo={ROUTES.guests}
        actions={
          <>
            <Tooltip title="Edit guest">
              <IconButton aria-label="Edit guest" onClick={() => navigate(ROUTES.guestEdit(guest.id))} className="rc-icon-outlined">
                <Pencil size={18} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete guest">
              <IconButton aria-label="Delete guest" onClick={() => void deleteGuest()} className="rc-icon-outlined rc-icon-danger">
                <Trash2 size={18} />
              </IconButton>
            </Tooltip>
          </>
        }
      />

      {justCreated && (
        <Alert severity="success" onClose={() => setJustCreated(false)} className="rc-alert">
          <strong>Guest registered.</strong> Receipt {latestReceipt?.receiptNo} is ready. Send it on WhatsApp now.
        </Alert>
      )}

      <div className="rc-details__grid">
        <div className="rc-details__main">
          <section className="rc-card rc-profile" style={{ order: 1 }}>
            <div className="rc-profile__head">
              <span className={`rc-avatar rc-avatar--lg rc-avatar--${guest.gender.toLowerCase()}`}>{initials(guest.fullName)}</span>
              <div>
                <StatusChip status={guest.paymentStatus} />
                {guest.mobile ? (
                  <a href={`tel:${guest.countryCode}${guest.mobile}`} className="rc-profile__phone">
                    <Phone size={15} /> {formatPhone(guest.countryCode, guest.mobile)}
                  </a>
                ) : (
                  <span className="rc-profile__phone rc-muted">
                    <Phone size={15} /> No mobile number
                  </span>
                )}
              </div>
            </div>
            <dl className="rc-dl">
              <div><dt>Gender</dt><dd>{guest.gender}</dd></div>
              <div><dt>Guest ID</dt><dd className="rc-mono">{guest.guestCode}</dd></div>
              <div><dt>Registered</dt><dd>{formatDate(guest.registrationDate)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDateTime(guest.updatedAt)}</dd></div>
            </dl>
            <div className="rc-attendance-row">
              <div>
                <span className="rc-field-label">Attendance</span>
                <AttendanceChip checkedInAt={guest.checkedInAt} withTime />
              </div>
              <CheckInButton guest={guest} />
            </div>
          </section>

          <section className="rc-card" style={{ order: 2 }}>
            <div className="rc-card__head">
              <h2>Payment summary</h2>
              {guest.pendingAmount > 0 && !isMobile && (
                <Button variant="contained" startIcon={<Wallet size={18} />} onClick={() => openPayment(guest.id)}>
                  Add payment
                </Button>
              )}
            </div>
            <div className="rc-summary-3">
              <div>
                <span>Price</span>
                <strong>{formatCurrency(guest.totalFee)}</strong>
                {event && event.fee !== guest.totalFee && <small className="rc-muted">Custom · event {formatCurrency(event.fee)}</small>}
              </div>
              <div><span>Received</span><strong className="rc-text-success">{formatCurrency(guest.amountPaid)}</strong></div>
              <div><span>Pending</span><strong className={guest.pendingAmount > 0 ? 'rc-text-danger' : ''}>{formatCurrency(guest.pendingAmount)}</strong></div>
            </div>
            <div className="rc-progress">
              <LinearProgress variant="determinate" value={Math.min(100, paidPct)} color={guest.paymentStatus === 'Paid' ? 'success' : 'warning'} />
              <span>{paidPct}% paid</span>
            </div>
          </section>

          <section className="rc-card" style={{ order: 5 }}>
            <div className="rc-card__head">
              <h2>Payment history</h2>
              <span className="rc-muted">{history.length} record{history.length === 1 ? '' : 's'}</span>
            </div>
            {history.length === 0 ? (
              <EmptyState
                title="No payments yet"
                message="Record the first installment when the guest pays."
                action={<Button variant="outlined" onClick={() => openPayment(guest.id)}>Record payment</Button>}
              />
            ) : (
              <ol className="rc-timeline">
                {history.map((p) => (
                  <li key={p.id}>
                    <span className="rc-timeline__dot" aria-hidden />
                    <div className="rc-timeline__body">
                      <div className="rc-timeline__top">
                        <strong>{formatCurrency(p.amount)}</strong>
                        <span className="rc-pill">{p.method}</span>
                      </div>
                      <small>
                        {formatDate(p.paymentDate)} · <span className="rc-mono">{p.transactionId}</span>
                      </small>
                      {p.notes && <p>{p.notes}</p>}
                    </div>
                    <div className="rc-timeline__actions">
                      <IconButton aria-label={`Edit payment ${p.transactionId}`} onClick={() => openEditPayment(p)} size="small">
                        <Pencil size={16} />
                      </IconButton>
                      <IconButton aria-label={`Delete payment ${p.transactionId}`} onClick={() => void deletePayment(p)} size="small" className="rc-icon-danger">
                        <Trash2 size={16} />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {event && (
            <section className="rc-card" style={{ order: 6 }}>
              <div className="rc-card__head">
                <h2>Event</h2>
                <span className={`rc-pill ${event.registrationStatus === 'Open' ? 'rc-pill--success' : ''}`}>
                  Registrations {event.registrationStatus.toLowerCase()}
                </span>
              </div>
              <h3 className="rc-event-name">{event.name}</h3>
              <p className="rc-icon-line"><CalendarDays size={16} /> {formatDate(event.date)}</p>
              <p className="rc-icon-line"><MapPin size={16} /> {event.venue}</p>
              {event.description && <p className="rc-muted">{event.description}</p>}
            </section>
          )}
        </div>

        <aside className="rc-details__side">
          <section className="rc-card rc-qr-card" style={{ order: 3 }}>
            <h2>Entry QR code</h2>
            <QRCodeImage token={guest.verificationToken} size={isMobile ? 220 : 200} label="Scan to verify registration" />
            <p className="rc-muted rc-small">Contains only a verification code – no personal details.</p>
            <Link to={ROUTES.verify(guest.verificationToken)} className="rc-link" target="_blank">
              Open verification page
            </Link>
          </section>

          <section className="rc-card" style={{ order: 4 }}>
            <div className="rc-card__head">
              <h2>Latest receipt</h2>
              {guestReceipts.length > 1 && <span className="rc-muted">{guestReceipts.length} issued</span>}
            </div>
            {latestReceipt ? (
              <div className="rc-latest-receipt">
                <Link to={ROUTES.receiptDetails(latestReceipt.id)} className="rc-latest-receipt__link">
                  <strong className="rc-mono">{latestReceipt.receiptNo}</strong>
                  <small>{formatDateTime(latestReceipt.generatedAt)}</small>
                  <span>
                    Paid {formatCurrency(latestReceipt.amountPaid)} · Pending {formatCurrency(latestReceipt.pendingAmount)}
                  </span>
                </Link>
                {outdated && (
                  <Alert
                    severity="warning"
                    className="rc-alert"
                    action={
                      <Button color="inherit" size="small" onClick={() => void regenerate()} disabled={regenerating} startIcon={<RefreshCw size={14} />}>
                        Update
                      </Button>
                    }
                  >
                    Balance changed since this receipt.
                  </Alert>
                )}
              </div>
            ) : (
              <p className="rc-muted">No receipt yet.</p>
            )}
            <ReceiptActions guestId={guest.id} showView layout="stack" />
            <p className="rc-muted rc-small">WhatsApp opens with the message prefilled. Tap send in WhatsApp to deliver it.</p>
          </section>
        </aside>
      </div>

      {isMobile && (
        <div className="rc-action-bar">
          <Button
            variant="outlined"
            className="rc-btn-whatsapp-outline"
            startIcon={<MessageCircle size={18} />}
            onClick={() => void shareWhatsApp(guest.id)}
            disabled={isBusy(guest.id)}
          >
            WhatsApp
          </Button>
          <Button variant="contained" startIcon={<Wallet size={18} />} onClick={() => openPayment(guest.id)} disabled={guest.pendingAmount <= 0}>
            {guest.pendingAmount > 0 ? 'Add payment' : 'Fully paid'}
          </Button>
        </div>
      )}
    </div>
  );
}
