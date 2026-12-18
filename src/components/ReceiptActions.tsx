import { Button, CircularProgress } from '@mui/material';
import { Download, MessageCircle, Receipt as ReceiptIcon } from 'lucide-react';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import type { Receipt } from '@/types';

interface ReceiptActionsProps {
  guestId: string;
  /** Share this exact receipt instead of the guest's current one */
  receipt?: Receipt;
  showView?: boolean;
  layout?: 'row' | 'stack';
  /** Called before navigating to the receipt page (e.g. to close a dialog) */
  onNavigate?: () => void;
}

export function ReceiptActions({ guestId, receipt, showView = false, layout = 'row', onNavigate }: ReceiptActionsProps) {
  const { shareWhatsApp, downloadPdf, viewReceipt, isBusy } = useReceiptActions();
  return (
    <div className={`rc-receipt-actions rc-receipt-actions--${layout}`}>
      <Button
        variant="contained"
        className="rc-btn-whatsapp"
        onClick={() => void shareWhatsApp(guestId, receipt)}
        disabled={isBusy(guestId)}
        startIcon={isBusy(guestId, 'whatsapp') ? <CircularProgress size={16} color="inherit" /> : <MessageCircle size={18} />}
      >
        Send WhatsApp Receipt
      </Button>
      <Button
        variant="outlined"
        onClick={() => void downloadPdf(guestId, receipt)}
        disabled={isBusy(guestId)}
        startIcon={isBusy(guestId, 'pdf') ? <CircularProgress size={16} color="inherit" /> : <Download size={18} />}
      >
        Download PDF
      </Button>
      {showView && (
        <Button
          variant="text"
          onClick={() => {
            onNavigate?.();
            void viewReceipt(guestId);
          }}
          disabled={isBusy(guestId)}
          startIcon={<ReceiptIcon size={18} />}
        >
          View receipt
        </Button>
      )}
    </div>
  );
}
