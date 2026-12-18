import { CircularProgress } from '@mui/material';

interface InfiniteFooterProps {
  sentinelRef: (node: HTMLElement | null) => void;
  hasMore: boolean;
  total: number;
  noun?: string;
}

/** Sentinel + status line under an infinitely scrolling list (from useInfiniteList). */
export function InfiniteFooter({ sentinelRef, hasMore, total, noun }: InfiniteFooterProps) {
  return (
    <div className="rc-infinite-footer" ref={sentinelRef} aria-live="polite">
      {hasMore ? (
        <>
          <CircularProgress size={18} /> Loading more…
        </>
      ) : (
        total > 0 && <span>Showing all {total}{noun ? ` ${noun}` : ''}</span>
      )}
    </div>
  );
}
