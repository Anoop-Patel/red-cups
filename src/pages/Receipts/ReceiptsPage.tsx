import { Button, IconButton, Pagination, Tooltip } from '@mui/material';
import { InfiniteFooter } from '@/components/InfiniteFooter';
import { useInfiniteList } from '@/hooks/useInfiniteList';
import { Download, Eye, MessageCircle, Receipt as ReceiptIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { SearchField } from '@/components/SearchField';
import { EmptyState, LoadingState } from '@/components/States';
import { StatusChip } from '@/components/StatusChip';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useDebounce } from '@/hooks/useDebounce';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { useResponsive } from '@/hooks/useResponsive';
import { isReceiptOutdated } from '@/services/receiptService';
import { formatCurrency, formatDateTime } from '@/utils/format';

const PAGE = 12;

export default function ReceiptsPage() {
  const { receipts, guestById, payments, loading } = useData();
  const { shareWhatsApp, downloadPdf, isBusy } = useReceiptActions();
  const { isMobile } = useResponsive();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [latestOnly, setLatestOnly] = useState(true);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(q);

  const list = useMemo(() => {
    const query = debouncedQ.trim().toLowerCase();
    const seen = new Set<string>();
    return receipts.filter((r) => {
      if (latestOnly) {
        if (seen.has(r.guestId)) return false;
        seen.add(r.guestId);
      }
      if (!query) return true;
      return (
        r.receiptNo.toLowerCase().includes(query) ||
        r.guestName.toLowerCase().includes(query) ||
        (!!r.mobile && r.mobile.includes(query.replace(/\D/g, '') || '§')) ||
        r.eventName.toLowerCase().includes(query)
      );
    });
  }, [receipts, debouncedQ, latestOnly]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const safePage = Math.min(page, pages);
  // Phones scroll infinitely; larger screens keep page numbers
  const infinite = useInfiniteList(list, PAGE, `${debouncedQ}|${latestOnly}`);
  const rows = isMobile ? infinite.visible : list.slice((safePage - 1) * PAGE, safePage * PAGE);

  return (
    <>
      <PageHeader title="Receipts" subtitle="Every receipt is a snapshot of the guest's balance when it was issued" />
      <div className="rc-toolbar rc-sticky">
        <div className="rc-toolbar__row">
          <SearchField value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Receipt no., guest, mobile or event" />
        </div>
        <div className="rc-chip-scroll">
          <button type="button" className={`rc-filter-chip ${latestOnly ? 'is-active' : ''}`} onClick={() => { setLatestOnly(true); setPage(1); }}>
            Latest per guest
          </button>
          <button type="button" className={`rc-filter-chip ${!latestOnly ? 'is-active' : ''}`} onClick={() => { setLatestOnly(false); setPage(1); }}>
            All issued ({receipts.length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState rows={6} />
      ) : list.length === 0 ? (
        <EmptyState icon={ReceiptIcon} title="No receipts found" message="Receipts are created when you register a guest or record a payment." />
      ) : (
        <div className="rc-card-list rc-card-list--receipts">
          {rows.map((r) => {
            const guest = guestById.get(r.guestId);
            const latestPay = payments.find((p) => p.guestId === r.guestId) ?? null;
            const stale = guest ? isReceiptOutdated(r, guest, latestPay) : false;
            return (
              <article key={r.id} className="rc-receipt-row">
                <Link to={ROUTES.receiptDetails(r.id)} className="rc-receipt-row__main">
                  <span className="rc-receipt-row__no rc-mono">{r.receiptNo}</span>
                  <strong>{r.guestName}</strong>
                  <small>{r.eventName} · {formatDateTime(r.generatedAt)}</small>
                </Link>
                <div className="rc-receipt-row__money">
                  <StatusChip status={r.paymentStatus} size="sm" />
                  <small>
                    Paid {formatCurrency(r.amountPaid)} · Due {formatCurrency(r.pendingAmount)}
                  </small>
                  {stale && <small className="rc-text-warning">Superseded</small>}
                </div>
                <div className="rc-row-actions">
                  <Tooltip title="View">
                    <IconButton aria-label={`View ${r.receiptNo}`} onClick={() => navigate(ROUTES.receiptDetails(r.id))}>
                      <Eye size={18} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Download PDF">
                    <IconButton aria-label={`Download ${r.receiptNo}`} onClick={() => void downloadPdf(r.guestId, r)} disabled={isBusy(r.guestId)}>
                      <Download size={18} />
                    </IconButton>
                  </Tooltip>
                  {guest && (
                    <Tooltip title={stale ? 'Send updated receipt on WhatsApp' : 'Send on WhatsApp'}>
                      <IconButton
                        aria-label={`Send ${r.receiptNo} on WhatsApp`}
                        className="rc-icon-whatsapp"
                        onClick={() => void shareWhatsApp(r.guestId, stale ? undefined : r)}
                        disabled={isBusy(r.guestId)}
                      >
                        <MessageCircle size={18} />
                      </IconButton>
                    </Tooltip>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {isMobile && !loading && <InfiniteFooter sentinelRef={infinite.sentinelRef} hasMore={infinite.hasMore} total={infinite.total} noun="receipts" />}
      {!isMobile && pages > 1 && (
        <div className="rc-pagination">
          <Pagination count={pages} page={safePage} onChange={(_, p) => setPage(p)} color="primary" siblingCount={isMobile ? 0 : 1} />
        </div>
      )}
      {!loading && receipts.length > 0 && !isMobile && (
        <p className="rc-muted rc-small">
          Showing {rows.length} of {list.length}. <Button size="small" onClick={() => navigate(ROUTES.guests)}>Go to guests</Button>
        </p>
      )}
    </>
  );
}
