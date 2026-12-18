import {
  Button,
  IconButton,
  CircularProgress,
  MenuItem,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
} from '@mui/material';
import { Download, MessageCircle, Pencil, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { SearchField } from '@/components/SearchField';
import { EmptyState, LoadingState } from '@/components/States';
import { StatusChip } from '@/components/StatusChip';
import { PAYMENT_METHODS, ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { usePaymentFlow } from '@/context/PaymentFlowContext';
import { useDebounce } from '@/hooks/useDebounce';
import { useInfiniteList } from '@/hooks/useInfiniteList';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { useResponsive } from '@/hooks/useResponsive';
import { matchGuest } from '@/layouts/GlobalSearch';
import { paymentService } from '@/services/paymentService';
import type { Payment } from '@/types';
import { downloadCSV } from '@/utils/csv';
import { isWithin, todayISO } from '@/utils/date';
import { formatCurrency, formatDate, formatPhone } from '@/utils/format';
import { sumAmounts } from '@/utils/money';

type TabKey = 'transactions' | 'pending';

export default function PaymentsPage() {
  const { payments, guests, guestById, eventById, loading, refresh } = useData();
  const { openPayment, openEditPayment } = usePaymentFlow();
  const { confirm, toast } = useFeedback();
  const { shareWhatsApp, isBusy } = useReceiptActions();
  const { isMobile } = useResponsive();
  const [params, setParams] = useSearchParams();
  const tab: TabKey = params.get('tab') === 'pending' ? 'pending' : 'transactions';

  const [q, setQ] = useState('');
  const debouncedQ = useDebounce(q);
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const filteredPayments = useMemo(() => {
    const query = debouncedQ.trim().toLowerCase();
    return payments.filter((p) => {
      const g = guestById.get(p.guestId);
      if (query && !(p.transactionId.toLowerCase().includes(query) || (g ? matchGuest(g, query) : p.guestName.toLowerCase().includes(query)))) return false;
      if (method && p.method !== method) return false;
      if (!isWithin(p.paymentDate, from || undefined, to || undefined)) return false;
      return true;
    });
  }, [payments, guestById, debouncedQ, method, from, to]);

  const pendingGuests = useMemo(
    () =>
      guests
        .filter((g) => g.pendingAmount > 0 && matchGuest(g, debouncedQ))
        .sort((a, b) => b.pendingAmount - a.pendingAmount),
    [guests, debouncedQ],
  );

  const BATCH = isMobile ? 15 : 25;
  const txList = useInfiniteList(filteredPayments, BATCH, `${debouncedQ}|${method}|${from}|${to}`);
  const dueList = useInfiniteList(pendingGuests, BATCH, debouncedQ);
  const active = tab === 'transactions' ? txList : dueList;
  const totalShown = sumAmounts(filteredPayments.map((p) => p.amount));
  const totalPending = sumAmounts(pendingGuests.map((g) => g.pendingAmount));

  const setTab = (t: TabKey) => {
    window.scrollTo({ top: 0 });
    setParams(t === 'pending' ? { tab: 'pending' } : {}, { replace: true });
  };

  const remove = async (p: Payment) => {
    const ok = await confirm({
      title: 'Delete this payment?',
      message: (
        <>
          {formatCurrency(p.amount)} from {p.guestName} on {formatDate(p.paymentDate)} (<span className="rc-mono">{p.transactionId}</span>) will be
          removed and their balance recalculated. Use this only for incorrect entries.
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

  const exportCsv = () =>
    downloadCSV(
      `red-cups-payments-${todayISO()}`,
      ['Transaction ID', 'Guest ID', 'Guest Name', 'Amount', 'Method', 'Payment Date', 'Notes'],
      filteredPayments.map((p) => [p.transactionId, guestById.get(p.guestId)?.guestCode ?? p.guestId, p.guestName, p.amount, p.method, p.paymentDate, p.notes]),
    );

  /** Sentinel + status line shown after each list; loads the next batch when scrolled into view. */
  const loadMoreFooter = (
    <div className="rc-infinite-footer" ref={active.sentinelRef} aria-live="polite">
      {active.hasMore ? (
        <>
          <CircularProgress size={18} /> Loading more…
        </>
      ) : (
        active.total > 0 && <span>Showing all {active.total}</span>
      )}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Record installments, correct entries and track dues"
        actions={
          <>
            {!isMobile && tab === 'transactions' && (
              <Button variant="outlined" startIcon={<Download size={18} />} onClick={exportCsv} disabled={!filteredPayments.length}>
                Export CSV
              </Button>
            )}
            <Button variant="contained" startIcon={<Wallet size={18} />} onClick={() => openPayment()}>
              Record payment
            </Button>
          </>
        }
      />

      <Tabs value={tab} onChange={(_, v: TabKey) => setTab(v)} className="rc-tabs" variant={isMobile ? 'fullWidth' : 'standard'}>
        <Tab value="transactions" label={`Transactions (${payments.length})`} />
        <Tab value="pending" label={`Pending (${guests.filter((g) => g.pendingAmount > 0).length})`} />
      </Tabs>

      <div className="rc-toolbar rc-sticky">
        <div className="rc-toolbar__row">
          <SearchField
            value={q}
            onChange={setQ}
            placeholder={tab === 'transactions' ? 'Search guest, mobile or transaction ID' : 'Search guest or mobile'}
          />
        </div>
        {tab === 'transactions' && (
          <div className="rc-toolbar__filters rc-toolbar__filters--wrap">
            <TextField select label="Method" value={method} onChange={(e) => setMethod(e.target.value)} size="small">
              <MenuItem value="">All methods</MenuItem>
              {PAYMENT_METHODS.map((m) => (
                <MenuItem key={m} value={m}>{m}</MenuItem>
              ))}
            </TextField>
            <TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} size="small" slotProps={{ inputLabel: { shrink: true } }} />
            <TextField label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} size="small" slotProps={{ inputLabel: { shrink: true } }} />
          </div>
        )}
      </div>

      <div className="rc-summary-line">
        {tab === 'transactions' ? (
          <>
            <span>{filteredPayments.length} payments</span>
            <strong className="rc-text-success">{formatCurrency(totalShown)}</strong>
          </>
        ) : (
          <>
            <span>{pendingGuests.length} guests with dues</span>
            <strong className="rc-text-danger">{formatCurrency(totalPending)}</strong>
          </>
        )}
      </div>

      {loading ? (
        <LoadingState rows={6} />
      ) : active.total === 0 ? (
        <EmptyState
          icon={Wallet}
          title={tab === 'transactions' ? 'No payments found' : 'No pending balances'}
          message={tab === 'transactions' ? 'Recorded payments will appear here.' : 'Every guest has paid in full.'}
        />
      ) : tab === 'transactions' ? (
        isMobile ? (
          <>
            <div className="rc-card-list">
              {txList.visible.map((p) => (
                <article key={p.id} className="rc-pay-card">
                  <div className="rc-pay-card__top">
                    <Link to={ROUTES.guestDetails(p.guestId)}>
                      <strong>{p.guestName}</strong>
                      <small>
                        {formatDate(p.paymentDate)} · {p.method}
                      </small>
                    </Link>
                    <strong className="rc-text-success">{formatCurrency(p.amount)}</strong>
                  </div>
                  <div className="rc-pay-card__bottom">
                    <span className="rc-mono rc-muted">{p.transactionId}</span>
                    <span>
                      <IconButton aria-label={`Edit ${p.transactionId}`} onClick={() => openEditPayment(p)}>
                        <Pencil size={17} />
                      </IconButton>
                      <IconButton aria-label={`Delete ${p.transactionId}`} onClick={() => void remove(p)} className="rc-icon-danger">
                        <Trash2 size={17} />
                      </IconButton>
                    </span>
                  </div>
                  {p.notes && <p className="rc-muted rc-small">{p.notes}</p>}
                </article>
              ))}
            </div>
            {loadMoreFooter}
          </>
        ) : (
          <div className="rc-card rc-card--flush">
            <TableContainer>
              <Table className="rc-table" aria-label="Payments">
                <TableHead>
                  <TableRow>
                    <TableCell>Transaction</TableCell>
                    <TableCell>Guest</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell>Method</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell className="rc-hide-tablet">Notes</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {txList.visible.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell className="rc-mono rc-nowrap">{p.transactionId}</TableCell>
                      <TableCell>
                        <Link to={ROUTES.guestDetails(p.guestId)} className="rc-cell-guest">
                          <strong>{p.guestName}</strong>
                          <small>{guestById.get(p.guestId)?.guestCode}</small>
                        </Link>
                      </TableCell>
                      <TableCell align="right" className="rc-text-success rc-nowrap">{formatCurrency(p.amount)}</TableCell>
                      <TableCell>{p.method}</TableCell>
                      <TableCell className="rc-nowrap">{formatDate(p.paymentDate)}</TableCell>
                      <TableCell className="rc-hide-tablet rc-cell-notes">{p.notes || '—'}</TableCell>
                      <TableCell align="right">
                        <div className="rc-row-actions">
                          <IconButton aria-label={`Edit ${p.transactionId}`} onClick={() => openEditPayment(p)}>
                            <Pencil size={17} />
                          </IconButton>
                          <IconButton aria-label={`Delete ${p.transactionId}`} onClick={() => void remove(p)} className="rc-icon-danger">
                            <Trash2 size={17} />
                          </IconButton>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {loadMoreFooter}
          </div>
        )
      ) : (
        <>
          <div className={isMobile ? 'rc-card-list' : 'rc-grid rc-grid--cards'}>
            {dueList.visible.map((g) => (
              <article key={g.id} className="rc-due-card">
                <Link to={ROUTES.guestDetails(g.id)} className="rc-due-card__who">
                  <strong>{g.fullName}</strong>
                  <small>{formatPhone(g.countryCode, g.mobile)} · {eventById.get(g.eventId)?.name}</small>
                </Link>
                <div className="rc-due-card__money">
                  <StatusChip status={g.paymentStatus} size="sm" />
                  <span>
                    <small>Pending</small>
                    <strong className="rc-text-danger">{formatCurrency(g.pendingAmount)}</strong>
                  </span>
                </div>
                <div className="rc-due-card__actions">
                  <Button
                    variant="outlined"
                    className="rc-btn-whatsapp-outline"
                    startIcon={<MessageCircle size={16} />}
                    onClick={() => void shareWhatsApp(g.id)}
                    disabled={isBusy(g.id)}
                  >
                    Receipt
                  </Button>
                  <Button variant="contained" startIcon={<Wallet size={16} />} onClick={() => openPayment(g.id)}>
                    Collect
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {loadMoreFooter}
        </>
      )}
    </>
  );
}
