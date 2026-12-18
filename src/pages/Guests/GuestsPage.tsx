import {
  Badge,
  Button,
  Drawer,
  IconButton,
  MenuItem,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  useMediaQuery,
} from '@mui/material';
import { Download, MessageCircle, SlidersHorizontal, UserPlus, Users, Wallet } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GuestActionsMenu } from '@/components/GuestActionsMenu';
import { GuestCard } from '@/components/GuestCard';
import { PageHeader } from '@/components/PageHeader';
import { SearchField } from '@/components/SearchField';
import { CheckInButton } from '@/components/Attendance';
import { EmptyState, LoadingState } from '@/components/States';
import { StatusChip } from '@/components/StatusChip';
import { DEFAULT_PAGE_SIZE, GENDERS, MOBILE_PAGE_SIZE, PAGE_SIZE_OPTIONS, PAYMENT_STATUSES, ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { usePaymentFlow } from '@/context/PaymentFlowContext';
import { useDebounce } from '@/hooks/useDebounce';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { useResponsive } from '@/hooks/useResponsive';
import { matchGuest } from '@/layouts/GlobalSearch';
import { guestService } from '@/services/guestService';
import type { Guest } from '@/types';
import { downloadCSV } from '@/utils/csv';
import { todayISO } from '@/utils/date';
import { formatCurrency, formatDate, formatPhone } from '@/utils/format';

type SortDir = 'newest' | 'oldest';
const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'due', label: 'Has dues' },
  ...PAYMENT_STATUSES.map((s) => ({ value: s, label: s })),
];

export default function GuestsPage() {
  const { guests, events, eventById, loading, refresh } = useData();
  const { confirm, toast } = useFeedback();
  const { openPayment } = usePaymentFlow();
  const { shareWhatsApp, isBusy } = useReceiptActions();
  const { isMobile } = useResponsive();
  // Portrait tablets get a 2-column card grid instead of a cramped table
  const useCards = useMediaQuery('(max-width: 899px)', { noSsr: true });
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const listTop = useRef<HTMLDivElement>(null);

  const [q, setQ] = useState(params.get('q') ?? '');
  const debouncedQ = useDebounce(q);
  const status = params.get('status') ?? '';
  const gender = params.get('gender') ?? '';
  const eventId = params.get('event') ?? '';
  const attendance = params.get('attendance') ?? '';
  const sort = (params.get('sort') as SortDir) || 'newest';
  const page = Math.max(0, Number(params.get('page') ?? 0));
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const size = isMobile ? MOBILE_PAGE_SIZE : pageSize;

  const update = (patch: Record<string, string>, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (resetPage) next.delete('page');
    next.delete('focus');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if ((params.get('q') ?? '') !== debouncedQ) update({ q: debouncedQ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  const filtered = useMemo(() => {
    const list = guests.filter((g) => {
      if (!matchGuest(g, debouncedQ)) return false;
      if (status === 'due' ? g.pendingAmount <= 0 : status && g.paymentStatus !== status) return false;
      if (gender && g.gender !== gender) return false;
      if (eventId && g.eventId !== eventId) return false;
      if (attendance === 'in' && !g.checkedInAt) return false;
      if (attendance === 'out' && g.checkedInAt) return false;
      return true;
    });
    return list.sort((a, b) => {
      const cmp = (a.registrationDate + a.createdAt).localeCompare(b.registrationDate + b.createdAt);
      return sort === 'newest' ? -cmp : cmp;
    });
  }, [guests, debouncedQ, status, gender, eventId, attendance, sort]);
  const checkedIn = filtered.filter((g) => g.checkedInAt).length;

  const pageCount = Math.max(1, Math.ceil(filtered.length / size));
  const safePage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(safePage * size, safePage * size + size);
  const activeFilters = [gender, eventId, attendance, sort !== 'newest' ? sort : ''].filter(Boolean).length;

  const handleDelete = async (g: Guest) => {
    const ok = await confirm({
      title: `Delete ${g.fullName}?`,
      message: `This permanently removes the guest along with their payment history and receipts. Paid so far: ${formatCurrency(g.amountPaid)}.`,
      confirmLabel: 'Delete guest',
      destructive: true,
    });
    if (!ok) return;
    try {
      await guestService.remove(g.id);
      await refresh();
      toast(`${g.fullName} deleted`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete guest', 'error');
    }
  };

  const exportCsv = () => {
    downloadCSV(
      `red-cups-guests-${todayISO()}`,
      ['Guest ID', 'Name', 'Mobile', 'Gender', 'Event', 'Total Fee', 'Paid', 'Pending', 'Status', 'Registration Date', 'Attendance', 'Checked In At'],
      filtered.map((g) => [
        g.guestCode,
        g.fullName,
        `${g.countryCode} ${g.mobile}`,
        g.gender,
        eventById.get(g.eventId)?.name ?? '',
        g.totalFee,
        g.amountPaid,
        g.pendingAmount,
        g.paymentStatus,
        g.registrationDate,
        g.checkedInAt ? 'Checked in' : 'Not checked in',
        g.checkedInAt ?? '',
      ]),
    );
  };

  const filterFields = (
    <>
      <TextField select label="Event" value={eventId} onChange={(e) => update({ event: e.target.value })} size={isMobile ? 'medium' : 'small'}>
        <MenuItem value="">All events</MenuItem>
        {events.map((e) => (
          <MenuItem key={e.id} value={e.id}>{e.name}</MenuItem>
        ))}
      </TextField>
      <TextField select label="Gender" value={gender} onChange={(e) => update({ gender: e.target.value })} size={isMobile ? 'medium' : 'small'}>
        <MenuItem value="">All genders</MenuItem>
        {GENDERS.map((g) => (
          <MenuItem key={g} value={g}>{g}</MenuItem>
        ))}
      </TextField>
      <TextField select label="Attendance" value={attendance} onChange={(e) => update({ attendance: e.target.value })} size={isMobile ? 'medium' : 'small'}>
        <MenuItem value="">All guests</MenuItem>
        <MenuItem value="in">Checked in</MenuItem>
        <MenuItem value="out">Not checked in</MenuItem>
      </TextField>
      <TextField select label="Registration date" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })} size={isMobile ? 'medium' : 'small'}>
        <MenuItem value="newest">Newest first</MenuItem>
        <MenuItem value="oldest">Oldest first</MenuItem>
      </TextField>
    </>
  );

  return (
    <>
      <PageHeader
        title="Guests"
        subtitle={loading ? 'Loading…' : `${filtered.length} of ${guests.length} guests · ${checkedIn} checked in`}
        actions={
          <>
            {!isMobile && (
              <Button variant="outlined" startIcon={<Download size={18} />} onClick={exportCsv} disabled={!filtered.length}>
                Export CSV
              </Button>
            )}
            {!isMobile && (
              <Button variant="contained" startIcon={<UserPlus size={18} />} onClick={() => navigate(ROUTES.guestNew)}>
                Add guest
              </Button>
            )}
          </>
        }
      />

      <div className="rc-toolbar rc-sticky" ref={listTop}>
        <div className="rc-toolbar__row">
          <SearchField value={q} onChange={setQ} placeholder={isMobile ? 'Name or mobile' : 'Name, mobile or guest ID'} autoFocus={params.get('focus') === 'search'} />
          {isMobile ? (
            <IconButton aria-label="Filters" onClick={() => setFiltersOpen(true)} className="rc-icon-outlined">
              <Badge badgeContent={activeFilters} color="primary">
                <SlidersHorizontal size={20} />
              </Badge>
            </IconButton>
          ) : (
            <div className="rc-toolbar__filters">{filterFields}</div>
          )}
        </div>
        <div className="rc-chip-scroll" role="tablist" aria-label="Payment status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={status === f.value}
              className={`rc-filter-chip ${status === f.value ? 'is-active' : ''}`}
              onClick={() => update({ status: f.value })}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={guests.length ? 'No guests match these filters' : 'No guests registered yet'}
          message={guests.length ? 'Try a different search or clear the filters.' : 'Add your first guest to start tracking payments.'}
          action={
            guests.length ? (
              <Button
                variant="outlined"
                onClick={() => {
                  setQ('');
                  setParams(new URLSearchParams(), { replace: true });
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button variant="contained" onClick={() => navigate(ROUTES.guestNew)}>Add guest</Button>
            )
          }
        />
      ) : useCards ? (
        <>
          <div className="rc-card-list rc-card-list--grid">
            {rows.map((g) => (
              <GuestCard key={g.id} guest={g} eventName={eventById.get(g.eventId)?.name} onDelete={(x) => void handleDelete(x)} />
            ))}
          </div>
          {pageCount > 1 && (
            <div className="rc-pagination">
              <Pagination
                count={pageCount}
                page={safePage + 1}
                onChange={(_, p) => {
                  update({ page: String(p - 1) }, false);
                  listTop.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                color="primary"
                siblingCount={0}
              />
            </div>
          )}
          <Button variant="text" startIcon={<Download size={18} />} onClick={exportCsv} fullWidth>
            Export CSV
          </Button>
        </>
      ) : (
        <div className="rc-card rc-card--flush">
          <TableContainer>
            <Table className="rc-table" aria-label="Guests">
              <TableHead>
                <TableRow>
                  <TableCell>Guest</TableCell>
                  <TableCell className="rc-hide-below-wide">Gender</TableCell>
                  <TableCell className="rc-hide-compact">Event</TableCell>
                  <TableCell align="right" className="rc-hide-below-wide">Total</TableCell>
                  <TableCell align="right">Paid</TableCell>
                  <TableCell align="right">Pending</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Attendance</TableCell>
                  <TableCell className="rc-hide-compact">
                    <TableSortLabel
                      active
                      direction={sort === 'newest' ? 'desc' : 'asc'}
                      onClick={() => update({ sort: sort === 'newest' ? 'oldest' : '' })}
                    >
                      Registered
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((g) => (
                  <TableRow key={g.id} hover className="rc-table__row" onClick={() => navigate(ROUTES.guestDetails(g.id))}>
                    <TableCell>
                      <div className="rc-cell-guest">
                        <strong>{g.fullName}</strong>
                        <small>{formatPhone(g.countryCode, g.mobile)}</small>
                        <small className="rc-show-compact">{eventById.get(g.eventId)?.name ?? '—'} · {formatDate(g.registrationDate)}</small>
                      </div>
                    </TableCell>
                    <TableCell className="rc-hide-below-wide">{g.gender}</TableCell>
                    <TableCell className="rc-cell-event rc-hide-compact">{eventById.get(g.eventId)?.name ?? '—'}</TableCell>
                    <TableCell align="right" className="rc-hide-below-wide">{formatCurrency(g.totalFee)}</TableCell>
                    <TableCell align="right" className="rc-text-success">{formatCurrency(g.amountPaid)}</TableCell>
                    <TableCell align="right" className={g.pendingAmount > 0 ? 'rc-text-danger' : ''}>
                      {formatCurrency(g.pendingAmount)}
                    </TableCell>
                    <TableCell><StatusChip status={g.paymentStatus} size="sm" /></TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}><CheckInButton guest={g} /></TableCell>
                    <TableCell className="rc-hide-compact rc-nowrap">{formatDate(g.registrationDate)}</TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <div className="rc-row-actions">
                        <Tooltip title={g.pendingAmount > 0 ? 'Add payment' : 'Fully paid'}>
                          <span className="rc-hide-compact">
                            <IconButton aria-label={`Add payment for ${g.fullName}`} onClick={() => openPayment(g.id)} disabled={g.pendingAmount <= 0}>
                              <Wallet size={18} />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Send WhatsApp receipt">
                          <IconButton
                            className="rc-icon-whatsapp rc-hide-compact"
                            aria-label={`Send WhatsApp receipt to ${g.fullName}`}
                            onClick={() => void shareWhatsApp(g.id)}
                            disabled={isBusy(g.id)}
                          >
                            <MessageCircle size={18} />
                          </IconButton>
                        </Tooltip>
                        <GuestActionsMenu guest={g} onDelete={(x) => void handleDelete(x)} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={filtered.length}
            page={safePage}
            onPageChange={(_, p) => update({ page: String(p) }, false)}
            rowsPerPage={pageSize}
            rowsPerPageOptions={PAGE_SIZE_OPTIONS}
            onRowsPerPageChange={(e) => {
              setPageSize(Number(e.target.value));
              update({ page: '' });
            }}
          />
        </div>
      )}

      <Drawer anchor="bottom" open={filtersOpen} onClose={() => setFiltersOpen(false)} slotProps={{ paper: { className: 'rc-sheet' } }}>
        <div className="rc-sheet__handle" aria-hidden />
        <h2 className="rc-sheet__title">Filter guests</h2>
        <div className="rc-form rc-sheet__body">{filterFields}</div>
        <div className="rc-sheet__actions">
          <Button color="inherit" onClick={() => update({ gender: '', event: '', attendance: '', sort: '' })}>
            Reset
          </Button>
          <Button variant="contained" onClick={() => setFiltersOpen(false)}>
            Show {filtered.length} guests
          </Button>
        </div>
      </Drawer>
    </>
  );
}
