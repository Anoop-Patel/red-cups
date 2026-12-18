import { Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField } from '@mui/material';
import { CircleCheck, Download, Hourglass, IndianRupee, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BarChart } from '@/components/charts/BarChart';
import { StatusBar } from '@/components/charts/StatusBar';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { LoadingState } from '@/components/States';
import { PAYMENT_METHODS } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useResponsive } from '@/hooks/useResponsive';
import { computeStats, dailyCollection, eventRevenue, filterGuestsByDate, filterPaymentsByDate } from '@/services/reportService';
import { downloadCSV } from '@/utils/csv';
import { addDays, todayISO } from '@/utils/date';
import { formatCompactCurrency, formatCurrency, formatDate, formatShortDate } from '@/utils/format';
import { percent, sumAmounts } from '@/utils/money';

type Preset = '7' | '30' | 'month' | 'all' | 'custom';
const PRESETS: { key: Preset; label: string }[] = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
  { key: 'custom', label: 'Custom' },
];
const MAX_CHART_DAYS = 92;

export default function ReportsPage() {
  const { guests, payments, events, loading } = useData();
  const { isMobile } = useResponsive();
  const today = todayISO();
  const [preset, setPreset] = useState<Preset>('30');
  const [customFrom, setCustomFrom] = useState(addDays(today, -30));
  const [customTo, setCustomTo] = useState(today);

  const earliest = useMemo(
    () => [...payments.map((p) => p.paymentDate), ...guests.map((g) => g.registrationDate)].sort()[0] ?? today,
    [payments, guests, today],
  );

  const [from, to] = useMemo((): [string, string] => {
    switch (preset) {
      case '7':
        return [addDays(today, -6), today];
      case '30':
        return [addDays(today, -29), today];
      case 'month':
        return [`${today.slice(0, 8)}01`, today];
      case 'all':
        return [earliest, today];
      default:
        return customFrom <= customTo ? [customFrom, customTo] : [customTo, customFrom];
    }
  }, [preset, today, earliest, customFrom, customTo]);

  const rangeGuests = useMemo(() => filterGuestsByDate(guests, from, to), [guests, from, to]);
  const rangePayments = useMemo(() => filterPaymentsByDate(payments, from, to), [payments, from, to]);
  const stats = useMemo(() => computeStats(rangeGuests), [rangeGuests]);
  const collectedInRange = sumAmounts(rangePayments.map((p) => p.amount));
  const chartFrom = addDays(to, -(MAX_CHART_DAYS - 1)) > from ? addDays(to, -(MAX_CHART_DAYS - 1)) : from;
  const daily = useMemo(() => dailyCollection(payments, chartFrom, to), [payments, chartFrom, to]);
  const byEvent = useMemo(() => eventRevenue(events, rangeGuests).filter((r) => r.guests > 0), [events, rangeGuests]);
  const byMethod = PAYMENT_METHODS.map((m) => {
    const list = rangePayments.filter((p) => p.method === m);
    return { method: m, count: list.length, amount: sumAmounts(list.map((p) => p.amount)) };
  });
  const allDaily = useMemo(() => dailyCollection(payments, from, to), [payments, from, to]);

  const rangeLabel = `${formatDate(from)} – ${formatDate(to)}`;
  const suffix = `${from}_to_${to}`;

  const exportSummary = () =>
    downloadCSV(
      `red-cups-report-${suffix}`,
      ['Metric', 'Value'],
      [
        ['Period', rangeLabel],
        ['Guests registered', stats.totalGuests],
        ['Total event revenue (fees)', stats.totalRevenue],
        ['Collected from these guests', stats.totalCollected],
        ['Pending from these guests', stats.totalPending],
        ['Payments received in period', collectedInRange],
        ['Fully paid guests', stats.paidCount],
        ['Partially paid guests', stats.partialCount],
        ['Unpaid guests', stats.pendingCount],
      ],
    );

  const exportEvents = () =>
    downloadCSV(
      `red-cups-event-revenue-${suffix}`,
      ['Event', 'Guests', 'Expected', 'Collected', 'Pending', 'Collected %'],
      byEvent.map((r) => [r.eventName, r.guests, r.expected, r.collected, r.pending, percent(r.collected, r.expected)]),
    );

  const exportDaily = () =>
    downloadCSV(`red-cups-daily-collection-${suffix}`, ['Date', 'Payments', 'Amount'], allDaily.map((d) => [d.date, d.count, d.amount]));

  if (loading) return <LoadingState variant="cards" rows={4} />;

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={rangeLabel}
        actions={
          <Button variant="outlined" startIcon={<Download size={18} />} onClick={exportSummary}>
            {isMobile ? 'CSV' : 'Export summary'}
          </Button>
        }
      />

      <div className="rc-toolbar">
        <div className="rc-chip-scroll" role="tablist" aria-label="Date range">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={preset === p.key}
              className={`rc-filter-chip ${preset === p.key ? 'is-active' : ''}`}
              onClick={() => setPreset(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="rc-toolbar__filters rc-toolbar__filters--wrap">
            <TextField label="From" type="date" size="small" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }} />
            <TextField label="To" type="date" size="small" value={customTo} onChange={(e) => setCustomTo(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }} />
          </div>
        )}
      </div>

      <section className="rc-grid rc-grid--stats rc-grid--stats-4">
        <StatCard label="Event revenue" value={formatCompactCurrency(stats.totalRevenue)} icon={IndianRupee} tone="brand" hint={`${stats.totalGuests} guests registered`} />
        <StatCard label="Collected in period" value={formatCompactCurrency(collectedInRange)} icon={CircleCheck} tone="success" hint={`${rangePayments.length} payments`} />
        <StatCard label="Pending (these guests)" value={formatCompactCurrency(stats.totalPending)} icon={Hourglass} tone="danger" />
        <StatCard label="Guests" value={stats.totalGuests} icon={Users} tone="neutral" hint={`${percent(stats.paidCount, stats.totalGuests)}% fully paid`} />
      </section>

      <section className="rc-grid rc-grid--2-1">
        <div className="rc-card">
          <div className="rc-card__head">
            <div>
              <h2>Daily payment collection</h2>
              <p className="rc-muted">
                {formatCurrency(sumAmounts(daily.map((d) => d.amount)))}
                {chartFrom !== from ? ` · last ${MAX_CHART_DAYS} days shown` : ''}
              </p>
            </div>
            <Button size="small" startIcon={<Download size={16} />} onClick={exportDaily}>CSV</Button>
          </div>
          <BarChart
            ariaLabel={`Daily collection ${rangeLabel}`}
            height={220}
            data={daily.map((d) => ({
              key: d.date,
              label: formatShortDate(d.date),
              value: d.amount,
              detail: `${formatShortDate(d.date)}: ${formatCurrency(d.amount)} · ${d.count} payment${d.count === 1 ? '' : 's'}`,
            }))}
          />
        </div>
        <div className="rc-card">
          <div className="rc-card__head">
            <h2>Paid vs unpaid</h2>
          </div>
          <StatusBar counts={{ Paid: stats.paidCount, 'Partially Paid': stats.partialCount, Pending: stats.pendingCount }} />
          <h3 className="rc-subhead">By payment method</h3>
          <ul className="rc-method-list">
            {byMethod.map((m) => (
              <li key={m.method}>
                <span>{m.method}</span>
                <small className="rc-muted">{m.count}</small>
                <strong>{formatCurrency(m.amount)}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rc-card rc-card--flush">
        <div className="rc-card__head rc-card__head--pad">
          <h2>Event-wise revenue</h2>
          <Button size="small" startIcon={<Download size={16} />} onClick={exportEvents} disabled={!byEvent.length}>CSV</Button>
        </div>
        {byEvent.length === 0 ? (
          <p className="rc-muted rc-pad">No registrations in this period.</p>
        ) : isMobile ? (
          <ul className="rc-event-rev">
            {byEvent.map((r) => (
              <li key={r.eventId}>
                <strong>{r.eventName}</strong>
                <div>
                  <span>{r.guests} guests</span>
                  <span>Expected {formatCurrency(r.expected)}</span>
                  <span className="rc-text-success">Collected {formatCurrency(r.collected)}</span>
                  <span className="rc-text-danger">Pending {formatCurrency(r.pending)}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <TableContainer>
            <Table className="rc-table">
              <TableHead>
                <TableRow>
                  <TableCell>Event</TableCell>
                  <TableCell align="right">Guests</TableCell>
                  <TableCell align="right">Expected</TableCell>
                  <TableCell align="right">Collected</TableCell>
                  <TableCell align="right">Pending</TableCell>
                  <TableCell align="right">Collected %</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {byEvent.map((r) => (
                  <TableRow key={r.eventId}>
                    <TableCell>{r.eventName}</TableCell>
                    <TableCell align="right">{r.guests}</TableCell>
                    <TableCell align="right">{formatCurrency(r.expected)}</TableCell>
                    <TableCell align="right" className="rc-text-success">{formatCurrency(r.collected)}</TableCell>
                    <TableCell align="right" className="rc-text-danger">{formatCurrency(r.pending)}</TableCell>
                    <TableCell align="right">{percent(r.collected, r.expected)}%</TableCell>
                  </TableRow>
                ))}
                <TableRow className="rc-table__total">
                  <TableCell>Total</TableCell>
                  <TableCell align="right">{sumAmounts(byEvent.map((r) => r.guests))}</TableCell>
                  <TableCell align="right">{formatCurrency(sumAmounts(byEvent.map((r) => r.expected)))}</TableCell>
                  <TableCell align="right">{formatCurrency(sumAmounts(byEvent.map((r) => r.collected)))}</TableCell>
                  <TableCell align="right">{formatCurrency(sumAmounts(byEvent.map((r) => r.pending)))}</TableCell>
                  <TableCell align="right">
                    {percent(sumAmounts(byEvent.map((r) => r.collected)), sumAmounts(byEvent.map((r) => r.expected)))}%
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </section>
    </>
  );
}
