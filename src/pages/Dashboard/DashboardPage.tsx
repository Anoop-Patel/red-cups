import { Button } from '@mui/material';
import {
  CircleAlert,
  CircleCheck,
  Clock,
  Hourglass,
  IndianRupee,
  MessageCircle,
  Search,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart } from '@/components/charts/BarChart';
import { StatusBar } from '@/components/charts/StatusBar';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { EmptyState, LoadingState } from '@/components/States';
import { StatusChip } from '@/components/StatusChip';
import { ROUTES } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { usePaymentFlow } from '@/context/PaymentFlowContext';
import { useResponsive } from '@/hooks/useResponsive';
import { computeStats, dailyCollection } from '@/services/reportService';
import { addDays, todayISO } from '@/utils/date';
import { formatCompactCurrency, formatCurrency, formatDate, formatShortDate, initials } from '@/utils/format';
import { sumAmounts } from '@/utils/money';

const CHART_DAYS = 14;

export default function DashboardPage() {
  const { guests, payments, events, eventById, loading } = useData();
  const { admin } = useAuth();
  const { openPayment } = usePaymentFlow();
  const { isMobile } = useResponsive();
  const navigate = useNavigate();

  const stats = useMemo(() => computeStats(guests), [guests]);
  const today = todayISO();
  const series = useMemo(() => dailyCollection(payments, addDays(today, -(CHART_DAYS - 1)), today), [payments, today]);
  const periodTotal = sumAmounts(series.map((d) => d.amount));
  const recentGuests = guests.slice(0, 5);
  const recentPayments = payments.slice(0, 6);
  const upcoming = events.filter((e) => e.date >= today).slice(0, 3);
  const money = isMobile ? formatCompactCurrency : formatCurrency;

  if (loading) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <LoadingState variant="cards" rows={6} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`Hello, ${admin?.name.split(' ')[0] ?? 'Admin'}`}
        subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        actions={
          !isMobile && (
            <>
              <Button variant="outlined" startIcon={<Wallet size={18} />} onClick={() => openPayment()}>
                Record payment
              </Button>
              <Button variant="contained" startIcon={<UserPlus size={18} />} onClick={() => navigate(ROUTES.guestNew)}>
                Add guest
              </Button>
            </>
          )
        }
      />

      {isMobile && (
        <div className="rc-quick-actions" aria-label="Quick actions">
          <button type="button" onClick={() => navigate(ROUTES.guestNew)}>
            <UserPlus size={20} /> Add guest
          </button>
          <button type="button" onClick={() => openPayment()}>
            <Wallet size={20} /> Record payment
          </button>
          <button type="button" onClick={() => navigate(`${ROUTES.guests}?status=due`)}>
            <Hourglass size={20} /> Pending dues
          </button>
          <button type="button" onClick={() => navigate(`${ROUTES.guests}?focus=search`)}>
            <Search size={20} /> Find guest
          </button>
        </div>
      )}

      <section className="rc-grid rc-grid--stats" aria-label="Key figures">
        <StatCard
          label="Registered guests"
          value={stats.totalGuests}
          icon={Users}
          tone="brand"
          hint={`${stats.checkedInCount} checked in`}
          onClick={() => navigate(ROUTES.guests)}
        />
        <StatCard
          label="Collected"
          value={money(stats.totalCollected)}
          icon={IndianRupee}
          tone="success"
          hint={`of ${formatCompactCurrency(stats.totalRevenue)} expected`}
          onClick={() => navigate(ROUTES.payments)}
        />
        <StatCard
          label="Pending"
          value={money(stats.totalPending)}
          icon={Hourglass}
          tone="danger"
          onClick={() => navigate(`${ROUTES.guests}?status=due`)}
        />
        <StatCard label="Fully paid" value={stats.paidCount} icon={CircleCheck} tone="success" onClick={() => navigate(`${ROUTES.guests}?status=Paid`)} />
        <StatCard
          label="Partially paid"
          value={stats.partialCount}
          icon={Clock}
          tone="warning"
          onClick={() => navigate(`${ROUTES.guests}?status=${encodeURIComponent('Partially Paid')}`)}
        />
        <StatCard label="Unpaid" value={stats.pendingCount} icon={CircleAlert} tone="danger" onClick={() => navigate(`${ROUTES.guests}?status=Pending`)} />
      </section>

      <section className="rc-grid rc-grid--2-1">
        <div className="rc-card">
          <div className="rc-card__head">
            <div>
              <h2>Daily collection</h2>
              <p className="rc-muted">Last {CHART_DAYS} days · {formatCurrency(periodTotal)}</p>
            </div>
            <Link to={ROUTES.reports} className="rc-link">Reports</Link>
          </div>
          <BarChart
            ariaLabel={`Daily collection for the last ${CHART_DAYS} days, total ${formatCurrency(periodTotal)}`}
            data={series.map((d) => ({
              key: d.date,
              label: formatShortDate(d.date),
              value: d.amount,
              detail: `${formatShortDate(d.date)}: ${formatCurrency(d.amount)} · ${d.count} payment${d.count === 1 ? '' : 's'}`,
            }))}
          />
        </div>
        <div className="rc-card">
          <div className="rc-card__head">
            <h2>Payment status</h2>
          </div>
          <StatusBar counts={{ Paid: stats.paidCount, 'Partially Paid': stats.partialCount, Pending: stats.pendingCount }} />
          {upcoming.length > 0 && (
            <>
              <h3 className="rc-subhead">Upcoming events</h3>
              <ul className="rc-mini-list">
                {upcoming.map((e) => {
                  const count = guests.filter((g) => g.eventId === e.id).length;
                  return (
                    <li key={e.id}>
                      <Link to={`${ROUTES.guests}?event=${e.id}`}>
                        <span>
                          <strong>{e.name}</strong>
                          <small>{formatDate(e.date)}</small>
                        </span>
                        <span className="rc-pill">{count} guests</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      <section className="rc-grid rc-grid--2">
        <div className="rc-card">
          <div className="rc-card__head">
            <h2>Recent registrations</h2>
            <Link to={ROUTES.guests} className="rc-link">View all</Link>
          </div>
          {recentGuests.length === 0 ? (
            <EmptyState title="No guests yet" action={<Button variant="contained" onClick={() => navigate(ROUTES.guestNew)}>Add guest</Button>} />
          ) : (
            <ul className="rc-activity">
              {recentGuests.map((g) => (
                <li key={g.id}>
                  <Link to={ROUTES.guestDetails(g.id)}>
                    <span className={`rc-avatar rc-avatar--${g.gender.toLowerCase()}`}>{initials(g.fullName)}</span>
                    <span className="rc-activity__body">
                      <strong>{g.fullName}</strong>
                      <small>{eventById.get(g.eventId)?.name ?? '—'} · {formatDate(g.registrationDate)}</small>
                    </span>
                    <StatusChip status={g.paymentStatus} size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rc-card">
          <div className="rc-card__head">
            <h2>Recent payments</h2>
            <Link to={ROUTES.payments} className="rc-link">View all</Link>
          </div>
          {recentPayments.length === 0 ? (
            <EmptyState title="No payments yet" message="Recorded payments will appear here." />
          ) : (
            <ul className="rc-activity">
              {recentPayments.map((p) => (
                <li key={p.id}>
                  <Link to={ROUTES.guestDetails(p.guestId)}>
                    <span className="rc-avatar rc-avatar--money"><IndianRupee size={16} /></span>
                    <span className="rc-activity__body">
                      <strong>{p.guestName}</strong>
                      <small>{p.method} · {formatDate(p.paymentDate)} · <span className="rc-mono">{p.transactionId}</span></small>
                    </span>
                    <strong className="rc-text-success rc-nowrap">+{formatCurrency(p.amount)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!isMobile && (
            <p className="rc-muted rc-small rc-hint-row">
              <MessageCircle size={14} /> Receipts open in WhatsApp for you to send – delivery isn&apos;t tracked.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
