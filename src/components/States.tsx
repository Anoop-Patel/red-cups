import { Button, Skeleton } from '@mui/material';
import { CircleAlert, Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function LoadingState({ rows = 4, variant = 'list' }: { rows?: number; variant?: 'list' | 'cards' | 'page' }) {
  if (variant === 'cards') {
    return (
      <div className="rc-grid rc-grid--stats" aria-busy="true" aria-label="Loading">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={112} />
        ))}
      </div>
    );
  }
  return (
    <div className="rc-stack" aria-busy="true" aria-label="Loading">
      {variant === 'page' && <Skeleton variant="rounded" height={160} />}
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={variant === 'page' ? 120 : 64} />
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  message?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
}

export function EmptyState({ title, message, icon: Icon = Inbox, action }: EmptyStateProps) {
  return (
    <div className="rc-empty" role="status">
      <span className="rc-empty__icon">
        <Icon size={26} aria-hidden />
      </span>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rc-empty rc-empty--error" role="alert">
      <span className="rc-empty__icon">
        <CircleAlert size={26} aria-hidden />
      </span>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <Button variant="outlined" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
