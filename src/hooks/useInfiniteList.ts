import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Client-side infinite scroll: shows `batch` more items whenever the
 * sentinel element scrolls into view. Resets when `resetKey` changes
 * (e.g. filters). With a paginated API, call `loadMore` to fetch the
 * next page instead of slicing.
 */
export const useInfiniteList = <T,>(items: T[], batch = 20, resetKey: unknown = null) => {
  const [count, setCount] = useState(batch);
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => setCount(batch), [resetKey, batch]);

  const hasMore = count < items.length;
  const loadMore = useCallback(() => setCount((c) => Math.min(c + batch, items.length)), [batch, items.length]);

  /** Attach to an element rendered after the list. */
  const sentinelRef = useCallback(
    (node: HTMLElement | null) => {
      observer.current?.disconnect();
      if (!node || !hasMore) return;
      observer.current = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) loadMore();
        },
        { rootMargin: '400px 0px' },
      );
      observer.current.observe(node);
    },
    [hasMore, loadMore],
  );

  useEffect(() => () => observer.current?.disconnect(), []);

  return { visible: items.slice(0, count), hasMore, loadMore, sentinelRef, shown: Math.min(count, items.length), total: items.length };
};
