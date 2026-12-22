"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdFree } from "@/components/ad-free-provider";
import { useAuth } from "@/components/auth-provider";
import { useBlocks } from "@/components/block-provider";
import { useFollow } from "@/components/follow-provider";
import type { FeedPost } from "@/components/feed-post-card";
import { usePostComments } from "@/components/post-comments-provider";
import { usePostLikes } from "@/components/post-likes-provider";
import { usePostMutations } from "@/components/post-mutations-provider";
import { SocialShell } from "@/components/social-shell";
import { demoSponsoredPost, demoUsers } from "@/lib/demo-data";
import { mergeDiscoveryPosts } from "@/lib/discovery-pagination";
import { buildDiscoveryFeed } from "@/lib/discovery-rules";
import { hasDeletedPostInChain } from "@/lib/post-reposts";

// Signed-out visitors still get a ranked discovery feed, just without the
// verified viewer's access to verified-only posts.
const anonymousViewer = {
  id: "anonymous-visitor",
  verified: false
};

const discoveryApiBase = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/discovery`;

type DiscoveryPagePayload = {
  posts: FeedPost[];
  nextCursor: string | null;
};

function parseDiscoveryPagePayload(value: unknown): DiscoveryPagePayload {
  if (!value || typeof value !== "object") {
    throw new Error("Discovery response is not an object.");
  }

  const payload = value as { posts?: unknown; nextCursor?: unknown };
  if (
    !Array.isArray(payload.posts) ||
    !(payload.nextCursor === null || typeof payload.nextCursor === "string")
  ) {
    throw new Error("Discovery response has an unexpected shape.");
  }

  return {
    posts: payload.posts as FeedPost[],
    nextCursor: payload.nextCursor
  };
}

async function fetchDiscoveryPage(
  page: string,
  signal?: AbortSignal
): Promise<DiscoveryPagePayload> {
  const response = await fetch(`${discoveryApiBase}/${encodeURIComponent(page)}`, {
    signal,
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Discovery page request failed with ${response.status}.`);
  }

  return parseDiscoveryPagePayload(await response.json());
}

export default function DiscoveryPage() {
  const { user } = useAuth();
  const { showSponsoredDiscovery } = useAdFree();
  const { blockedPairs } = useBlocks();
  const { followedUserIds } = useFollow();
  const { getLikers } = usePostLikes();
  const { getComments } = usePostComments();
  const { localPosts, resolvePost, isDeleted } = usePostMutations();
  const viewer = user ?? anonymousViewer;
  const [serverPosts, setServerPosts] = useState<FeedPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setServerPosts([]);
    setNextCursor(null);
    setLoadError("");
    setIsLoadingMore(false);
    setIsLoadingInitial(true);
    loadingMoreRef.current = false;

    fetchDiscoveryPage("1", controller.signal)
      .then((page) => {
        if (!active) {
          return;
        }
        setServerPosts(page.posts);
        setNextCursor(page.nextCursor);
      })
      .catch(() => {
        if (!active || controller.signal.aborted) {
          return;
        }
        setLoadError("Could not load trending posts. Check your connection and try again.");
      })
      .finally(() => {
        if (active) {
          setIsLoadingInitial(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMoreRef.current) {
      return;
    }

    const cursor = nextCursor;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    setLoadError("");

    try {
      const page = await fetchDiscoveryPage(cursor);
      setServerPosts((current) => mergeDiscoveryPosts(current, page.posts));
      setNextCursor(page.nextCursor);
    } catch {
      setLoadError("Could not load more trending posts.");
    } finally {
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [nextCursor]);

  const retry = useCallback(() => {
    if (nextCursor) {
      void loadMore();
    } else {
      setReloadKey((key) => key + 1);
    }
  }, [loadMore, nextCursor]);

  const posts = useMemo(() => {
    const localCandidates = user
      ? localPosts
          .map((post) => resolvePost(post))
          .filter((post) => post.authorId === user.id)
          .filter((post) => !hasDeletedPostInChain(post, isDeleted))
      : [];
    const candidatePosts = new Map<string, FeedPost>();
    const sponsoredCandidates: FeedPost[] =
      showSponsoredDiscovery && serverPosts.length > 0 ? [demoSponsoredPost] : [];
    for (const post of [...serverPosts, ...localCandidates, ...sponsoredCandidates]) {
      if (!candidatePosts.has(post.id)) {
        candidatePosts.set(post.id, post);
      }
    }
    const candidates = [...candidatePosts.values()];
    if (!candidates.length) {
      return [];
    }

    const engagement = Object.fromEntries(
      candidates.map((post) => [
        post.id,
        {
          likes: getLikers(post.id).length,
          comments: getComments(post.id).length
        }
      ])
    );
    const rankedPosts = buildDiscoveryFeed(
      candidates,
      { id: viewer.id, verified: viewer.verified },
      {
        followed: followedUserIds,
        blocks: blockedPairs,
        limit: candidates.length,
        engagement,
        // The viewer's own posts and reposts join the ranked list, then the
        // audience rules decide which ones are visible.
        allowedOwnPostIds: new Set(
          candidates
            .filter((post) => post.authorId === viewer.id)
            .map((post) => post.id)
        ),
        // Sponsored posts appear only for the free plan and for ad-free
        // subscribers who explicitly opt in.
        includeSponsored: showSponsoredDiscovery
      }
    );

    // Keep the canonical demo author record when one exists, including for
    // posts that were loaded from a static discovery page.
    return rankedPosts.map((post) => ({
      ...post,
      author: demoUsers.find((entry) => entry.id === post.authorId) ?? post.author
    }));
  }, [
    blockedPairs,
    followedUserIds,
    getComments,
    getLikers,
    isDeleted,
    localPosts,
    resolvePost,
    serverPosts,
    showSponsoredDiscovery,
    user,
    viewer.id,
    viewer.verified
  ]);

  const discoveryPaging = useMemo(
    () => ({
      hasMore: nextCursor !== null,
      isLoadingInitial,
      isLoadingMore,
      loadError,
      onLoadMore: () => {
        void loadMore();
      },
      onRetry: retry
    }),
    [isLoadingInitial, isLoadingMore, loadError, loadMore, nextCursor, retry]
  );

  return <SocialShell feed={posts} mode="discovery" discoveryPaging={discoveryPaging} />;
}
