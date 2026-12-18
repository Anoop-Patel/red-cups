/* ------------------------------------------------------------------ *
 * WhatsApp receipts.
 *
 * Today: click-to-chat. We open WhatsApp (app or Web) with the guest's
 * number and a prefilled message; the ADMIN presses send. Opening the
 * link is NOT proof of delivery, so the app never reports "delivered".
 *
 * Later: implement `MessagingProvider` with the WhatsApp Business
 * (Cloud) API on the backend and swap `activeProvider`. The UI calls
 * `whatsappService.shareReceipt()` either way.
 * ------------------------------------------------------------------ */
import type { AppSettings, Receipt } from '@/types';
import { formatCurrency, formatDate, firstName } from '@/utils/format';
import { getVerificationUrl } from './qrService';

export interface ShareResult {
  /** 'opened' = WhatsApp was opened for the admin; delivery is unknown. */
  status: 'opened' | 'queued' | 'failed';
  url?: string;
}

export interface MessagingProvider {
  name: string;
  shareReceipt(receipt: Receipt, settings: AppSettings, target?: Window | null): Promise<ShareResult>;
}

/** wa.me / api.whatsapp.com need the full international number, digits only. */
export const toWhatsAppNumber = (countryCode: string, mobile: string): string =>
  `${countryCode}${mobile}`.replace(/\D/g, '');

export const buildReceiptMessage = (receipt: Receipt, settings: AppSettings): string => {
  const org = settings.organizationName;
  const isFirst = receipt.amountPaid === 0 || receipt.paymentAmount === receipt.amountPaid;
  const lines = [
    `Hello ${firstName(receipt.guestName)}! 👋`,
    '',
    isFirst
      ? `Thank you for registering with ${org}! ❤️`
      : `Thank you! We have received your payment for ${receipt.eventName}. ❤️`,
    '',
    isFirst
      ? 'Your event registration has been successfully recorded.'
      : 'Here is your updated receipt.',
    '',
    '🎟️ *REGISTRATION RECEIPT*',
    '',
    `Name: ${receipt.guestName}`,
    `Event: ${receipt.eventName}`,
    receipt.eventDate ? `Event Date: ${formatDate(receipt.eventDate)}` : null,
    `Receipt ID: ${receipt.receiptNo}`,
    `Guest ID: ${receipt.guestCode}`,
    `Total Fee: ${formatCurrency(receipt.totalFee)}`,
    `Amount Paid: ${formatCurrency(receipt.amountPaid)}`,
    `Pending Amount: ${formatCurrency(receipt.pendingAmount)}`,
    `Payment Status: *${receipt.paymentStatus.toUpperCase()}*`,
    receipt.transactionId ? `Last Transaction: ${receipt.transactionId} (${formatDate(receipt.paymentDate)})` : null,
    '',
    receipt.paymentStatus === 'Paid'
      ? 'Your registration is confirmed and fully paid. ✅'
      : receipt.paymentStatus === 'Partially Paid'
        ? `Your registration is confirmed. Please clear the pending ${formatCurrency(receipt.pendingAmount)} before the event.`
        : `Your registration is recorded. Please pay ${formatCurrency(receipt.pendingAmount)} to confirm your spot.`,
    '',
    settings.receiptFooterNote,
    `Verify your receipt: ${getVerificationUrl(receipt.verificationToken)}`,
    '',
    `For any queries, contact the ${org} team${settings.contactPhone ? ` at ${settings.contactPhone}` : ''}.`,
    '',
    'Thank you!',
    `Team ${org} ❤️`,
  ];
  return lines.filter((l): l is string => l !== null).join('\n');
};

/** api.whatsapp.com/send keeps emoji intact on both the app and WhatsApp Web. */
export const buildWhatsAppUrl = (countryCode: string, mobile: string, message: string): string =>
  `https://api.whatsapp.com/send?phone=${toWhatsAppNumber(countryCode, mobile)}&text=${encodeURIComponent(message)}`;

/**
 * Call synchronously inside a click handler, BEFORE any await, so mobile
 * Safari / popup blockers treat it as user-initiated. Pass the result to
 * `shareReceipt`.
 */
export const prepareShareWindow = (): Window | null => {
  // On phones, navigating the current tab hands off to the WhatsApp app cleanly.
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return null;
  return window.open('about:blank', '_blank');
};

const clickToChatProvider: MessagingProvider = {
  name: 'click-to-chat',
  async shareReceipt(receipt, settings, target) {
    const url = buildWhatsAppUrl(receipt.countryCode, receipt.mobile, buildReceiptMessage(receipt, settings));
    if (target && !target.closed) {
      target.opener = null;
      target.location.href = url;
    } else {
      window.location.href = url;
    }
    return { status: 'opened', url };
  },
};

const activeProvider: MessagingProvider = clickToChatProvider;

export const whatsappService = {
  providerName: activeProvider.name,
  buildReceiptMessage,
  buildWhatsAppUrl,
  prepareShareWindow,
  shareReceipt: (receipt: Receipt, settings: AppSettings, target?: Window | null) =>
    activeProvider.shareReceipt(receipt, settings, target),
};
