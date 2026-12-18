import { Skeleton } from '@mui/material';
import { useEffect, useState } from 'react';
import { getVerificationUrl, qrService } from '@/services/qrService';

/** QR for a guest's verification token (opaque – no personal data). */
export function QRCodeImage({ token, size = 180, label }: { token: string; size?: number; label?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    qrService
      .toDataUrl(getVerificationUrl(token), Math.max(320, size * 2))
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(null));
    return () => {
      alive = false;
    };
  }, [token, size]);

  return (
    <figure className="rc-qr" style={{ width: size }}>
      {src ? (
        <img src={src} width={size} height={size} alt="Verification QR code" />
      ) : (
        <Skeleton variant="rounded" width={size} height={size} />
      )}
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}
