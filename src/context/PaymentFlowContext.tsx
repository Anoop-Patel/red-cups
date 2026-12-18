/* Lets any screen open "Record payment" (optionally for a specific guest)
 * and then shows the updated balance with receipt-sharing actions –
 * the whole collection flow is 3 taps on a phone. */
import { Button, Dialog, DialogActions, DialogContent, IconButton } from '@mui/material';
import { CircleCheck, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { PaymentDialog } from '@/components/PaymentDialog';
import { ReceiptActions } from '@/components/ReceiptActions';
import { StatusChip } from '@/components/StatusChip';
import type { PaymentResult } from '@/services/paymentService';
import type { Payment } from '@/types';
import { formatCurrency } from '@/utils/format';
import { useData } from './DataContext';
import { useFeedback } from './FeedbackContext';

interface PaymentFlowValue {
  openPayment: (guestId?: string | null) => void;
  openEditPayment: (payment: Payment) => void;
}

const PaymentFlowContext = createContext<PaymentFlowValue | null>(null);

export function PaymentFlowProvider({ children }: { children: ReactNode }) {
  const { refresh } = useData();
  const { toast } = useFeedback();
  const [dialog, setDialog] = useState<{ open: boolean; guestId: string | null; payment: Payment | null }>({
    open: false,
    guestId: null,
    payment: null,
  });
  const [success, setSuccess] = useState<PaymentResult | null>(null);

  const openPayment = useCallback((guestId?: string | null) => setDialog({ open: true, guestId: guestId ?? null, payment: null }), []);
  const openEditPayment = useCallback((payment: Payment) => setDialog({ open: true, guestId: payment.guestId, payment }), []);
  const close = () => setDialog((d) => ({ ...d, open: false }));

  const onSaved = async (result: PaymentResult, mode: 'create' | 'edit') => {
    close();
    await refresh();
    if (mode === 'create') setSuccess(result);
    else toast('Payment updated. Balance recalculated.');
  };

  const value = useMemo(() => ({ openPayment, openEditPayment }), [openPayment, openEditPayment]);

  return (
    <PaymentFlowContext.Provider value={value}>
      {children}
      <PaymentDialog
        open={dialog.open}
        guestId={dialog.guestId}
        payment={dialog.payment}
        onClose={close}
        onSaved={(r, m) => void onSaved(r, m)}
      />
      <Dialog open={!!success} onClose={() => setSuccess(null)} fullWidth maxWidth="xs">
        {success && (
          <>
            <DialogContent className="rc-success">
              <IconButton aria-label="Close" onClick={() => setSuccess(null)} className="rc-success__close">
                <X size={20} />
              </IconButton>
              <span className="rc-success__icon">
                <CircleCheck size={34} />
              </span>
              <h2>{formatCurrency(success.payment.amount)} received</h2>
              <p>
                {success.guest.fullName} · {success.payment.method} · <span className="rc-mono">{success.payment.transactionId}</span>
              </p>
              <div className="rc-success__balance">
                <div>
                  <span>Paid</span>
                  <strong>{formatCurrency(success.guest.amountPaid)}</strong>
                </div>
                <div>
                  <span>Pending</span>
                  <strong className={success.guest.pendingAmount > 0 ? 'rc-text-danger' : 'rc-text-success'}>
                    {formatCurrency(success.guest.pendingAmount)}
                  </strong>
                </div>
              </div>
              <StatusChip status={success.guest.paymentStatus} size="lg" />
              {success.receipt && <p className="rc-muted">Receipt {success.receipt.receiptNo} generated</p>}
            </DialogContent>
            <DialogActions className="rc-dialog-actions rc-dialog-actions--stack">
              <ReceiptActions guestId={success.guest.id} receipt={success.receipt ?? undefined} showView layout="stack" onNavigate={() => setSuccess(null)} />
              <Button onClick={() => setSuccess(null)} color="inherit" fullWidth>
                Done
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </PaymentFlowContext.Provider>
  );
}

export const usePaymentFlow = () => {
  const ctx = useContext(PaymentFlowContext);
  if (!ctx) throw new Error('usePaymentFlow must be used inside PaymentFlowProvider');
  return ctx;
};
