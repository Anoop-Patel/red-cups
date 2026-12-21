/* Shared receipt actions: share on WhatsApp, download PDF, open receipt.
 * Each action first makes sure the guest's receipt reflects the latest
 * account (generating a new one if payments or fees changed). */
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { pdfService } from '@/services/pdfService';
import { receiptService } from '@/services/receiptService';
import { whatsappService } from '@/services/whatsappService';
import type { Receipt } from '@/types';

type Busy = { guestId: string; action: 'whatsapp' | 'pdf' | 'view' } | null;

export const useReceiptActions = () => {
  const { settings, receipts, refresh, guestById } = useData();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<Busy>(null);

  const current = useCallback(
    async (guestId: string): Promise<Receipt> => {
      const receipt = await receiptService.ensureCurrent(guestId);
      // a new receipt was generated → reload lists
      if (!receipts.some((r) => r.id === receipt.id)) void refresh();
      return receipt;
    },
    [receipts, refresh],
  );

  /** Must be called directly from a click handler (opens a window before awaiting). */
  const shareWhatsApp = useCallback(
    async (guestId: string, receipt?: Receipt) => {
      // Mobile number is optional: explain instead of opening an empty WhatsApp window
      if (!guestById.get(guestId)?.mobile) {
        toast('This guest has no mobile number. Edit the guest to add one, or download the PDF receipt instead.', 'error');
        return;
      }
      const target = whatsappService.prepareShareWindow();
      setBusy({ guestId, action: 'whatsapp' });
      try {
        const r = receipt ?? (await current(guestId));
        await whatsappService.shareReceipt(r, settings, target);
        toast('WhatsApp opened with the receipt. Press send in WhatsApp to deliver it.', 'info');
      } catch (err) {
        target?.close();
        toast(err instanceof Error ? err.message : 'Could not open WhatsApp', 'error');
      } finally {
        setBusy(null);
      }
    },
    [current, settings, toast, guestById],
  );

  const downloadPdf = useCallback(
    async (guestId: string, receipt?: Receipt) => {
      setBusy({ guestId, action: 'pdf' });
      try {
        const r = receipt ?? (await current(guestId));
        await pdfService.downloadReceipt(r, settings);
        toast(`Receipt ${r.receiptNo} downloaded`);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not create the PDF', 'error');
      } finally {
        setBusy(null);
      }
    },
    [current, settings, toast],
  );

  const viewReceipt = useCallback(
    async (guestId: string) => {
      setBusy({ guestId, action: 'view' });
      try {
        const r = await current(guestId);
        navigate(ROUTES.receiptDetails(r.id));
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not open the receipt', 'error');
      } finally {
        setBusy(null);
      }
    },
    [current, navigate, toast],
  );

  const isBusy = (guestId: string, action?: NonNullable<Busy>['action']) =>
    !!busy && busy.guestId === guestId && (!action || busy.action === action);

  return { shareWhatsApp, downloadPdf, viewReceipt, isBusy, busy };
};
