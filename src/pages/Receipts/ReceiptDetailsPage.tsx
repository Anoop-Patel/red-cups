import { Alert, Button } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { ReceiptActions } from '@/components/ReceiptActions';
import { ReceiptView } from '@/components/ReceiptView';
import { EmptyState, LoadingState } from '@/components/States';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { isReceiptOutdated } from '@/services/receiptService';

export default function ReceiptDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { receipts, guestById, payments, settings, loading } = useData();
  const receipt = receipts.find((r) => r.id === id);

  if (loading) return <LoadingState variant="page" rows={2} />;
  if (!receipt) {
    return (
      <EmptyState
        title="Receipt not found"
        message="It may have been removed along with its guest."
        action={<Button variant="contained" onClick={() => navigate(ROUTES.receipts)}>All receipts</Button>}
      />
    );
  }

  const guest = guestById.get(receipt.guestId);
  const latestPay = payments.find((p) => p.guestId === receipt.guestId) ?? null;
  const outdated = guest ? isReceiptOutdated(receipt, guest, latestPay) : false;

  return (
    <div className="rc-receipt-page">
      <PageHeader
        title={`Receipt ${receipt.receiptNo}`}
        subtitle={receipt.guestName}
        backTo={ROUTES.receipts}
        actions={guest && <Button variant="text" onClick={() => navigate(ROUTES.guestDetails(guest.id))}>Guest profile</Button>}
      />
      {!guest && <Alert severity="info" className="rc-alert">This guest no longer exists. The receipt is kept for your records.</Alert>}
      <ReceiptView receipt={receipt} organizationName={settings.organizationName} footerNote={settings.receiptFooterNote} outdated={outdated} />
      {guest && (
        <div className="rc-receipt-page__actions">
          {/* Outdated receipts are replaced by a fresh one when shared */}
          <ReceiptActions guestId={guest.id} receipt={outdated ? undefined : receipt} />
        </div>
      )}
    </div>
  );
}
