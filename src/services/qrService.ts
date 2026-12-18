import QRCode from 'qrcode';
import { ROUTES } from '@/config/constants';

/**
 * The QR code encodes only a verification URL containing an opaque random
 * token – never a name, phone number or amount.
 */
export const getVerificationUrl = (token: string): string => `${window.location.origin}${ROUTES.verify(token)}`;

export const qrService = {
  async toDataUrl(text: string, size = 320): Promise<string> {
    return QRCode.toDataURL(text, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111827', light: '#FFFFFF' },
    });
  },
};
