import { APP_CONFIG } from '@/config/constants';

interface LogoProps {
  compact?: boolean;
  inverted?: boolean;
  size?: number;
}

/** Brand mark placeholder – swap the SVG for the final logo asset. */
export function Logo({ compact = false, inverted = false, size = 34 }: LogoProps) {
  return (
    <span className={`rc-logo ${inverted ? 'rc-logo--inverted' : ''}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="rc-logo__bg" />
        <path d="M18 18h28l-4 32a4 4 0 0 1-4 3.5H26a4 4 0 0 1-4-3.5z" className="rc-logo__cup" />
        <path d="M19.5 28h25" className="rc-logo__band" strokeWidth="3" />
      </svg>
      {!compact && <span className="rc-logo__text">{APP_CONFIG.brandName}</span>}
    </span>
  );
}
