/** Random identifiers. A backend would issue these in production. */

export const uid = (prefix = ''): string => {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}${rand}`;
};

/** Unguessable, non-personal token encoded in the guest's QR code. */
export const verificationToken = (): string => {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
};

export const sequenceId = (prefix: string, year: number, seq: number, width = 3): string =>
  `${prefix}-${year}-${String(seq).padStart(width, '0')}`;
