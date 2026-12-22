import type { FeedPost } from "@/components/feed-post-card";
import type { VerificationSealVariant } from "@/components/verified-seal";
import type { PostPoll } from "./post-poll";

export type RepostActor = {
  id: string;
  displayName: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
};

export function isRepostByViewer(
  post: Pick<FeedPost, "repostedBy">,
  viewerId: string | null | undefined
) {
  return typeof viewerId === "string" && viewerId.length > 0 && post.repostedBy?.id === viewerId;
}

export function isRepost(post: Pick<FeedPost, "originalPost" | "repostedBy">) {
  return Boolean(post.originalPost || post.repostedBy);
}

/** A repost's audience always comes from the root original post. */
export function getPostAudience(
  post: Pick<FeedPost, "visibility" | "originalPost">
): string {
  let current: Pick<FeedPost, "visibility" | "originalPost"> = post;
  while (current.originalPost) {
    current = current.originalPost;
  }
  return current.visibility;
}

/**
 * Ads and your own posts or reposts cannot be reposted. The whole chain is
 * checked, so another user's repost of your post is blocked as well.
 */
export function canRepostPost(
  post: Pick<FeedPost, "authorId" | "isAd" | "originalPost" | "repostedBy">,
  actorId?: string | null
) {
  if (post.isAd) {
    return false;
  }
  if (!actorId) {
    return true;
  }
  if (post.repostedBy?.id === actorId) {
    return false;
  }

  let current: Pick<FeedPost, "authorId" | "originalPost"> | undefined = post;
  while (current) {
    if (current.authorId === actorId) {
      return false;
    }
    current = current.originalPost;
  }

  return true;
}

/** Reposts cannot receive an audience change from an update. */
export function sanitizePostUpdate(
  post: Pick<FeedPost, "originalPost" | "repostedBy"> | undefined,
  changes: Partial<FeedPost>
): Partial<FeedPost> {
  if (!post || !isRepost(post) || !("visibility" in changes)) {
    return changes;
  }

  const { visibility: _ignoredVisibility, ...safeChanges } = changes;
  return safeChanges;
}

export function hasRepostByViewer(
  posts: readonly FeedPost[],
  viewerId: string | null | undefined,
  originalPostId: string
) {
  if (!viewerId) {
    return false;
  }

  return posts.some(
    (post) => post.repostedBy?.id === viewerId && post.originalPost?.id === originalPostId
  );
}

export function referencesPost(post: FeedPost, postId: string) {
  let current: FeedPost | undefined = post.originalPost;

  while (current) {
    if (current.id === postId) {
      return true;
    }
    current = current.originalPost;
  }

  return false;
}

/** True when the post or any post it references has been deleted. */
export function hasDeletedPostInChain(
  post: Pick<FeedPost, "id" | "originalPost">,
  isDeleted: (id: string) => boolean
): boolean {
  let current: Pick<FeedPost, "id" | "originalPost"> | undefined = post;
  while (current) {
    if (isDeleted(current.id)) {
      return true;
    }
    current = current.originalPost;
  }
  return false;
}

/** Optional words and poll added to a repost. */
export type RepostContent = {
  text?: string;
  poll?: PostPoll | null;
};

function getRepostContentFields(content?: RepostContent): Partial<FeedPost> {
  const text = content?.text?.trim();
  const poll = content?.poll ?? undefined;
  if (poll) {
    return { ...(text ? { text } : {}), poll, contentType: "poll" };
  }
  if (text) {
    return { text, contentType: "text" };
  }
  return {};
}

export function createRepostPost(
  originalPost: FeedPost,
  actor: RepostActor,
  now = Date.now(),
  content?: RepostContent
): FeedPost {
  return {
    id: `repost-${originalPost.id}-${now}`,
    authorId: actor.id,
    createdAt: new Date(now).toISOString(),
    // A repost always uses the original poster's audience.
    visibility: getPostAudience(originalPost),
    repostedBy: {
      id: actor.id,
      displayName: actor.displayName,
      avatar: actor.avatar,
      verified: actor.verified,
      verificationType: actor.verificationType
    },
    ...getRepostContentFields(content),
    originalPost
  };
}

export function addRepostPost(
  posts: FeedPost[],
  originalPost: FeedPost,
  actor: RepostActor,
  now = Date.now(),
  content?: RepostContent
): FeedPost[] {
  if (!canRepostPost(originalPost, actor.id) || hasRepostByViewer(posts, actor.id, originalPost.id)) {
    return posts;
  }

  return [createRepostPost(originalPost, actor, now, content), ...posts];
}
