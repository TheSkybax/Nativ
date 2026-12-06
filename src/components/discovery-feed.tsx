"use client";

import { useEffect, useRef, useState } from "react";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import type { VerificationSealVariant } from "./verified-seal";

export function DiscoveryFeed({
  posts,
  viewerId,
  viewerVerificationType = "standard"
}: {
  posts: FeedPost[];
  viewerId: string;
  viewerVerificationType?: VerificationSealVariant;
}) {
  const [visibleCount, setVisibleCount] = useState(3);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const hasMore = visibleCount < posts.length;
  const visiblePosts = posts.slice(0, Math.min(visibleCount, posts.length));

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((count) => count + 3);
        }
      },
      { rootMargin: "240px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore]);

  if (posts.length === 0) {
    return <div className="empty-state">No recommendations yet.</div>;
  }

  return (
    <div className="feed-stack">
      {visiblePosts.map((post, index) => (
        <FeedPostCard
          key={`${post.id}-${index}`}
          post={post}
          showDiscoveryScore
          viewerId={viewerId}
          viewerVerificationType={viewerVerificationType}
        />
      ))}
      {hasMore ? (
        <div ref={loadMoreRef} className="load-more-status" aria-live="polite">
          Loading more recommendations...
        </div>
      ) : (
        <p className="load-more-status" role="status">You&apos;re all caught up.</p>
      )}
    </div>
  );
}
