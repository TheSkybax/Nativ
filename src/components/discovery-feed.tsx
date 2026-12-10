"use client";

import { useEffect, useRef, useState } from "react";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import type { VerificationSealVariant } from "./verified-seal";

const PAGE_SIZE = 3;

export function DiscoveryFeed({
  posts,
  viewerId,
  viewerVerificationType = "standard"
}: {
  posts: FeedPost[];
  viewerId?: string;
  viewerVerificationType?: VerificationSealVariant;
}) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || posts.length === 0) {
      return;
    }

    // Re-observing after every page keeps loading while the sentinel is in
    // view, so the feed never runs dry no matter how fast it is scrolled.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((count) => count + PAGE_SIZE);
        }
      },
      { rootMargin: "240px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [posts.length, visibleCount]);

  if (posts.length === 0) {
    return <div className="empty-state">No recommendations yet.</div>;
  }

  // Discovery is a prototype of an endless recommendation feed: the demo pool
  // is finite, so each page cycles back through the ranked posts instead of
  // ever ending. There is deliberately no "you're all caught up" state.
  const visiblePosts = Array.from({ length: visibleCount }, (_, index) => posts[index % posts.length]);

  return (
    <div className="feed-stack">
      {visiblePosts.map((post, index) => (
        <FeedPostCard
          key={`${post.id}-${index}`}
          post={post}
          relatedPosts={posts}
          showDiscoveryScore
          viewerId={viewerId}
          viewerVerificationType={viewerVerificationType}
        />
      ))}
      <div ref={loadMoreRef} className="load-more-status">
        Loading more recommendations...
      </div>
    </div>
  );
}
