/* A4 PDF receipt. jsPDF is imported lazily so it is only downloaded when
 * an admin actually downloads a receipt. Core PDF fonts have no ₹ glyph,
 * so amounts are written as "Rs." here. */
import type { AppSettings, PaymentStatus, Receipt } from '@/types';
import { formatCurrencyPlain, formatDate, formatDateTime, formatPhone } from '@/utils/format';
import { getVerificationUrl, qrService } from './qrService';

const BRAND: [number, number, number] = [185, 28, 28];
const INK: [number, number, number] = [17, 24, 39];
const MUTED: [number, number, number] = [100, 116, 139];
const LINE: [number, number, number] = [226, 232, 240];

const STATUS_COLORS: Record<PaymentStatus, { fg: [number, number, number]; bg: [number, number, number] }> = {
  Paid: { fg: [21, 128, 61], bg: [220, 252, 231] },
  'Partially Paid': { fg: [180, 83, 9], bg: [254, 243, 199] },
  Pending: { fg: [185, 28, 28], bg: [254, 226, 226] },
};

export const pdfService = {
  async buildReceiptPdf(receipt: Receipt, settings: AppSettings) {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const W = 210;
    const M = 18; // page margin
    const org = settings.organizationName;

    /* ---------- Header band ---------- */
    doc.setFillColor(...BRAND);
    doc.rect(0, 0, W, 42, 'F');
    // Logo placeholder: white rounded square with cup glyph
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(M, 11, 20, 20, 4, 4, 'F');
    doc.setFillColor(...BRAND);
    // cup silhouette (trapezoid) matching the app logo
    doc.lines([[11, 0], [-1.8, 11], [-7.4, 0], [-1.8, -11]], M + 4.5, 15.5, [1, 1], 'F', true);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.9);
    doc.line(M + 5, 19.5, M + 15.5, 19.5);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(org.toUpperCase(), M + 26, 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Event Registration & Payment Receipt', M + 26, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(receipt.receiptNo, W - M, 19, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Issued ${formatDateTime(receipt.generatedAt)}`, W - M, 25, { align: 'right' });
    doc.text(`Guest ID ${receipt.guestCode}`, W - M, 30.5, { align: 'right' });

    /* ---------- Status badge ---------- */
    let y = 54;
    const status = STATUS_COLORS[receipt.paymentStatus];
    const label = receipt.paymentStatus.toUpperCase();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const badgeW = doc.getTextWidth(label) + 12;
    doc.setFillColor(...status.bg);
    doc.roundedRect(M, y - 6, badgeW, 9, 4.5, 4.5, 'F');
    doc.setTextColor(...status.fg);
    doc.text(label, M + 6, y);

    doc.setTextColor(...INK);
    doc.setFontSize(16);
    doc.text(receipt.guestName, M, y + 13);

    /* ---------- QR code (right column) ---------- */
    const qrSize = 46;
    const qrX = W - M - qrSize;
    const qrY = y - 8;
    const qr = await qrService.toDataUrl(getVerificationUrl(receipt.verificationToken), 360);
    doc.setDrawColor(...LINE);
    doc.roundedRect(qrX - 3, qrY - 3, qrSize + 6, qrSize + 14, 3, 3, 'S');
    doc.addImage(qr, 'PNG', qrX, qrY, qrSize, qrSize, 'qr', 'FAST');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text('Scan to verify at entry', qrX + qrSize / 2, qrY + qrSize + 6, { align: 'center' });

    /* ---------- Detail rows ---------- */
    const row = (labelText: string, value: string, x: number, yy: number) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      doc.text(labelText.toUpperCase(), x, yy);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...INK);
      doc.text(value || '—', x, yy + 5.5, { maxWidth: 62 });
    };

    y += 26;
    row('Mobile', formatPhone(receipt.countryCode, receipt.mobile), M, y);
    row('Gender', receipt.gender, M + 64, y);
    y += 15;
    row('Registration date', formatDate(receipt.registrationDate), M, y);
    row('Guest ID', receipt.guestCode, M + 64, y);

    /* ---------- Event block ---------- */
    y += 20;
    doc.setDrawColor(...LINE);
    doc.line(M, y - 6, W - M, y - 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...BRAND);
    doc.text('EVENT', M, y);
    y += 8;
    row('Event', receipt.eventName, M, y);
    row('Event date', formatDate(receipt.eventDate), M + 110, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text('VENUE', M, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(receipt.eventVenue || '—', M, y + 5.5, { maxWidth: W - 2 * M });

    /* ---------- Payment summary ---------- */
    y += 20;
    doc.line(M, y - 6, W - M, y - 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...BRAND);
    doc.text('PAYMENT SUMMARY', M, y);
    y += 6;
    const summary: [string, string, boolean][] = [
      ['Total event fee', formatCurrencyPlain(receipt.totalFee), false],
      ['Amount paid', formatCurrencyPlain(receipt.amountPaid), false],
      ['Pending amount', formatCurrencyPlain(receipt.pendingAmount), true],
    ];
    summary.forEach(([l, v, strong], i) => {
      const ry = y + i * 11;
      if (strong) {
        doc.setFillColor(248, 250, 252);
        doc.rect(M, ry, W - 2 * M, 11, 'F');
      }
      doc.setFont('helvetica', strong ? 'bold' : 'normal');
      doc.setFontSize(strong ? 12 : 11);
      doc.setTextColor(...INK);
      doc.text(l, M + 4, ry + 7.3);
      doc.text(v, W - M - 4, ry + 7.3, { align: 'right' });
      doc.setDrawColor(...LINE);
      doc.line(M, ry + 11, W - M, ry + 11);
    });
    y += summary.length * 11 + 12;

    /* ---------- Latest transaction ---------- */
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...BRAND);
    doc.text('LATEST TRANSACTION', M, y);
    y += 8;
    if (receipt.transactionId) {
      row('Transaction ID', receipt.transactionId, M, y);
      row('Payment date', formatDate(receipt.paymentDate), M + 50, y);
      row('Method', receipt.paymentMethod ?? '—', M + 95, y);
      row('Amount', formatCurrencyPlain(receipt.paymentAmount ?? 0), M + 130, y);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(...MUTED);
      doc.text('No payment has been recorded yet.', M, y + 3);
    }

    /* ---------- Footer ---------- */
    const fy = 262;
    doc.setDrawColor(...LINE);
    doc.line(M, fy - 8, W - M, fy - 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(settings.receiptFooterNote, M, fy, { maxWidth: W - 2 * M });
    doc.setTextColor(...MUTED);
    const contact = [settings.contactPhone, settings.contactEmail].filter(Boolean).join('  ·  ');
    doc.text(`Queries: ${org} team${contact ? `  ·  ${contact}` : ''}`, M, fy + 6);
    doc.setFontSize(8);
    doc.text('This is a computer-generated receipt and does not require a signature.', M, fy + 12);
    doc.setFillColor(...BRAND);
    doc.rect(0, 293, W, 4, 'F');

    return doc;
  },

  async downloadReceipt(receipt: Receipt, settings: AppSettings): Promise<void> {
    const doc = await this.buildReceiptPdf(receipt, settings);
    const safeName = receipt.guestName.replace(/[^\w]+/g, '_');
    doc.save(`${receipt.receiptNo}_${safeName}.pdf`);
  },
};
