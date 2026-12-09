"use client";

import React, { useEffect, useRef, useState } from "react";
import { Skeleton } from "./Skeleton";

export interface InfiniteScrollListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  keyExtractor: (item: T, index: number) => string;
  /** Backend pagination: whether more items exist on the server */
  hasMore?: boolean;
  /** Backend pagination: whether a page fetch is currently in flight */
  loadingMore?: boolean;
  /** Backend pagination: callback triggered when sentinel enters viewport */
  onLoadMore?: () => void | Promise<void>;
  /** Client-side incremental batching size when onLoadMore is omitted */
  pageSize?: number;
  /** Number of skeleton rows shown while loading more */
  skeletonCount?: number;
  /** Custom skeleton row renderer */
  renderSkeleton?: (index: number) => React.ReactNode;
  /** Rendered when items is empty and not loading */
  emptyState?: React.ReactNode;
  /** Initial loading state when items is empty */
  loading?: boolean;
  /** Container className */
  className?: string;
  /** Optional footer text when all items are loaded */
  endMessage?: React.ReactNode;
}

function DefaultSkeletonRow() {
  return (
    <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.06] bg-white/50 dark:bg-white/[0.02] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-4 w-14 rounded-full" />
      </div>
      <Skeleton className="h-3 w-44" />
    </div>
  );
}

export function InfiniteScrollList<T>({
  items,
  renderItem,
  keyExtractor,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  pageSize,
  skeletonCount = 3,
  renderSkeleton,
  emptyState,
  loading = false,
  className = "space-y-1.5",
  endMessage,
}: InfiniteScrollListProps<T>) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(pageSize ?? items.length);

  // Keep visibleCount synced when items shrink or pageSize changes
  useEffect(() => {
    if (!pageSize) {
      setVisibleCount(items.length);
      return;
    }
    setVisibleCount((prev) => {
      if (items.length <= pageSize) return items.length;
      return Math.max(pageSize, Math.min(prev, items.length));
    });
  }, [items.length, pageSize]);

  const isClientPaginated = Boolean(pageSize && !onLoadMore);
  const effectiveHasMore = isClientPaginated ? visibleCount < items.length : hasMore;
  const displayedItems = isClientPaginated ? items.slice(0, visibleCount) : items;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !effectiveHasMore || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting) return;
        if (isClientPaginated && pageSize) {
          setVisibleCount((prev) => Math.min(items.length, prev + pageSize));
        } else if (onLoadMore) {
          void onLoadMore();
        }
      },
      { rootMargin: "120px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [effectiveHasMore, loadingMore, isClientPaginated, pageSize, items.length, onLoadMore]);

  if (loading && items.length === 0) {
    return (
      <div className={className}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <React.Fragment key={`init-skel-${idx}`}>
            {renderSkeleton ? renderSkeleton(idx) : <DefaultSkeletonRow />}
          </React.Fragment>
        ))}
      </div>
    );
  }

  if (items.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className={className}>
      {displayedItems.map((item, idx) => (
        <React.Fragment key={keyExtractor(item, idx)}>
          {renderItem(item, idx)}
        </React.Fragment>
      ))}

      {loadingMore && (
        <div className="space-y-1.5 pt-1">
          {Array.from({ length: skeletonCount }).map((_, idx) => (
            <React.Fragment key={`more-skel-${idx}`}>
              {renderSkeleton ? renderSkeleton(idx) : <DefaultSkeletonRow />}
            </React.Fragment>
          ))}
        </div>
      )}

      {effectiveHasMore && <div ref={sentinelRef} className="h-3 w-full" aria-hidden="true" />}

      {!effectiveHasMore && !loadingMore && displayedItems.length > 0 && endMessage && (
        <div className="pt-2 pb-1 text-center text-[10px] font-medium text-zinc-400 dark:text-zinc-500">
          {endMessage}
        </div>
      )}
    </div>
  );
}
