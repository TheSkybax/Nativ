"use client";

import { useEffect, useRef } from "react";
import type { RepostContent } from "@/lib/post-reposts";
import { FeedEndMessage } from "./feed-end-message";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import type { VerificationSealVariant } from "./verified-seal";

export function DiscoveryFeed({
  posts,
  viewerId,
  viewerVerificationType = "standard",
  onRepost,
  onTagClick,
  isSearching = false,
  hasActiveFilters = false,
  hasMore = false,
  isLoadingInitial = false,
  isLoadingMore = false,
  loadError = "",
  onLoadMore,
  onRetry
}: {
  posts: FeedPost[];
  viewerId?: string;
  viewerVerificationType?: VerificationSealVariant;
  onRepost?: (post: FeedPost, content?: RepostContent) => void;
  onTagClick?: (tag: string) => void;
  isSearching?: boolean;
  hasActiveFilters?: boolean;
  hasMore?: boolean;
  isLoadingInitial?: boolean;
  isLoadingMore?: boolean;
  loadError?: string;
  onLoadMore?: () => void;
  onRetry?: () => void;
}) {
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (
      !target ||
      !hasMore ||
      !onLoadMore ||
      isLoadingInitial ||
      isLoadingMore ||
      loadError
    ) {
      return;
    }

    // Content filters need the full ranked list to match Following's complete
    // filtering. While one is active, load every remaining page in order.
    if (hasActiveFilters) {
      onLoadMore();
      return;
    }

    // Re-observing after every page keeps loading while the sentinel is in
    // view, so the feed keeps pulling new posts as long as the server has more.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: "320px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasActiveFilters, hasMore, isLoadingInitial, isLoadingMore, loadError, onLoadMore]);

  const hasPosts = posts.length > 0;
  const showInitialLoading = isLoadingInitial && !hasPosts;
  const isMatching = isSearching || hasActiveFilters;
  const relatedPosts = posts;

  return (
    <div className="feed-stack">
      {showInitialLoading ? (
        <div className="load-more-status" role="status">
          Loading trending posts...
        </div>
      ) : null}

      {!showInitialLoading
        ? posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              relatedPosts={relatedPosts}
              onRepost={onRepost}
              onTagClick={onTagClick}
              viewerId={viewerId}
              viewerVerificationType={viewerVerificationType}
            />
          ))
        : null}

      {loadError ? (
        <div className="load-more-status load-more-error" role="alert">
          <span>{loadError}</span>
          {onRetry ? (
            <button className="text-button" type="button" onClick={onRetry}>
              Try again
            </button>
          ) : null}
        </div>
      ) : null}

      {!showInitialLoading && !loadError && hasMore ? (
        <div ref={loadMoreRef} className="load-more-status" aria-live="polite">
          {isLoadingMore ? (
            isMatching ? "Loading more results..." : "Loading more trending posts..."
          ) : (
            <button className="text-button" type="button" onClick={onLoadMore}>
              {isMatching ? "Load more results" : "Load more posts"}
            </button>
          )}
        </div>
      ) : null}

      {!showInitialLoading && !isLoadingInitial && !loadError && !hasMore && !isLoadingMore ? (
        hasPosts ? (
          <FeedEndMessage>
            {isMatching ? "End of matching posts." : "You've reached the end of trending posts."}
          </FeedEndMessage>
        ) : (
          <div className="empty-state">
            {isSearching
              ? "No posts match your search."
              : hasActiveFilters
                ? "No posts match these filters."
                : "No trending posts yet."}
          </div>
        )
      ) : null}
    </div>
  );
}
