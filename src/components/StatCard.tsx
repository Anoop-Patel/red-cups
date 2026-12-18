import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: 'brand' | 'success' | 'warning' | 'danger' | 'neutral';
  hint?: ReactNode;
  onClick?: () => void;
}

export function StatCard({ label, value, icon: Icon, tone = 'neutral', hint, onClick }: StatCardProps) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`rc-stat rc-stat--${tone} ${onClick ? 'rc-stat--clickable' : ''}`} onClick={onClick} type={onClick ? 'button' : undefined}>
      <span className="rc-stat__icon">
        <Icon size={18} strokeWidth={2.2} aria-hidden />
      </span>
      <span className="rc-stat__label">{label}</span>
      <span className="rc-stat__value">{value}</span>
      {hint && <span className="rc-stat__hint">{hint}</span>}
    </Tag>
  );
}
