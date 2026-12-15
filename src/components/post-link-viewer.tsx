"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import { FeedPostCard, type FeedPost } from "@/components/feed-post-card";
import { useFollow } from "@/components/follow-provider";
import { usePostMutations } from "@/components/post-mutations-provider";
import { demoDiscoveryPosts, demoPosts, demoUsers } from "@/lib/demo-data";
import { extraDiscoveryPosts } from "@/lib/discovery-seed-posts";
import { hasDeletedPostInChain } from "@/lib/post-reposts";
import { canViewPostForViewer } from "@/lib/social-rules";

function toPostLinkFeedPost(
  post:
    | (typeof demoPosts)[number]
    | (typeof demoDiscoveryPosts)[number]
    | (typeof extraDiscoveryPosts)[number]
): FeedPost {
  const mapped: FeedPost = {
    id: post.id,
    authorId: post.authorId,
    text: post.text ?? "",
    createdAt: post.createdAt,
    visibility: post.visibility,
    isAd: "isAd" in post ? post.isAd : undefined,
    contentType: "poll" in post
      ? "poll"
      : post.id === "post-2"
        ? "photo"
        : post.id === "post-3"
          ? "long-form"
          : "text",
    poll: "poll" in post ? post.poll : undefined,
    tags: "tags" in post ? post.tags : undefined,
    author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
  };

  if ("originalPost" in post) {
    return {
      ...mapped,
      repostedBy: post.repostedBy,
      originalPost: toPostLinkFeedPost(post.originalPost)
    };
  }

  return mapped;
}

const demoFeedPosts = [...demoPosts, ...demoDiscoveryPosts, ...extraDiscoveryPosts]
  .filter((post) => !("isAd" in post && post.isAd))
  .map(toPostLinkFeedPost);

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export function PostLinkViewer() {
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { followedUserIds } = useFollow();
  const { localPosts, resolvePost, isDeleted, repostPost } = usePostMutations();
  const postId = searchParams.get("post")?.trim() ?? "";
  const viewer = user ? { id: user.id, verified: Boolean(user.verified) } : null;
  const candidate = postId
    ? [...localPosts, ...demoFeedPosts]
        .map((post) => resolvePost(post))
        .find((post) => post.id === postId)
    : undefined;
  const post =
    candidate &&
    !hasDeletedPostInChain(candidate, isDeleted) &&
    canViewPostForViewer(candidate, viewer, followedUserIds)
      ? candidate
      : undefined;

  // The query string is only available after hydration on a static export.
  if (!hydrated) {
    return (
      <section className="profile-page post-link-page" aria-busy="true">
        <div className="panel profile-posts-page-header">
          <p className="eyebrow">Shared post</p>
          <h1>Post</h1>
        </div>
      </section>
    );
  }

  if (!post) {
    return (
      <section className="empty-state profile-missing post-link-missing" role="alert">
        <p className="eyebrow">Shared post</p>
        <h1>Post not found</h1>
        <p className="muted">
          This link does not match a post you can see. It may be private or deleted.
        </p>
        <Link className="primary-action" href="/discovery">Go to Discovery</Link>
      </section>
    );
  }

  return (
    <div className="profile-page profile-posts-page post-link-page">
      <section className="panel profile-posts-page-header">
        <Link className="back-link" href="/discovery">← Back to Discovery</Link>
        <p className="eyebrow">Shared post</p>
        <h1>Post</h1>
      </section>
      <div className="feed-stack profile-posts-page-list">
        <FeedPostCard
          post={post}
          viewerId={user?.id}
          viewerVerificationType={user?.verificationType ?? "standard"}
          onRepost={repostPost}
        />
      </div>
    </div>
  );
}
