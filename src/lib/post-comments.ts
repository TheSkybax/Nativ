import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoUsers } from "./demo-data";
import { extraDiscoveryPosts, getExtraDiscoverySeed } from "./discovery-seed-posts";

export type PostComment = {
  id: string;
  userId: string;
  displayName: string;
  avatar: string;
  text: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
  createdAt?: string;
};

const commentsByPost: Record<string, readonly PostComment[]> = {
  "post-1": [
    { id: "comment-1", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "That's actually really interesting.", verified: false },
    { id: "comment-2", userId: "user-3", displayName: "Maya H.", avatar: "MH", text: "I was thinking the exact same thing.", verified: true, verificationType: "standard" }
  ],
  "post-2": [
    { id: "comment-3", userId: "user-3", displayName: "Maya H.", avatar: "MH", text: "That sounds like a great reset.", verified: true, verificationType: "standard" }
  ],
  "post-3": [
    { id: "comment-4", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "Clear rules make such a difference.", verified: false },
    { id: "comment-5", userId: "user-1", displayName: "Calvin M.", avatar: "CM", text: "Exactly. Trust needs something people can see.", verified: true, verificationType: "founder" }
  ],
  // Discovery posts are readable while signed out, so the first card needs a
  // thread guests can open and read without taking any action.
  "discovery-post-1": [
    { id: "comment-6", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "The old market is such a good place to shoot.", verified: false },
    { id: "comment-7", userId: "user-3", displayName: "Maya H.", avatar: "MH", text: "Six frames is a good constraint. I want to see the set.", verified: true, verificationType: "standard" }
  ]
};

const extraCommentTexts = [
  "This is a thoughtful point.",
  "I would like to try this in my own neighborhood.",
  "Thanks for sharing the details."
];

const extraCommentsCache = new Map<string, readonly PostComment[]>();

function getExtraDiscoveryComments(postId: string): readonly PostComment[] {
  const cached = extraCommentsCache.get(postId);
  if (cached) {
    return cached;
  }

  const seed = getExtraDiscoverySeed(postId);
  if (!seed || seed.commentCount < 1) {
    return [];
  }

  const candidates = demoUsers.filter((user) => user.id !== seed.authorId);
  const comments = Array.from({ length: seed.commentCount }, (_, index) => {
    const author = candidates[(seed.id.length + index) % candidates.length] ?? demoUsers[0];
    return {
      id: `${postId}-seed-comment-${index + 1}`,
      userId: author.id,
      displayName: author.displayName,
      avatar: author.avatar,
      text: extraCommentTexts[index % extraCommentTexts.length] ?? extraCommentTexts[0],
      verified: author.verified,
      verificationType: author.verificationType
    } satisfies PostComment;
  });

  extraCommentsCache.set(postId, comments);
  return comments;
}

export function getDemoCommentsForPost(postId: string): readonly PostComment[] {
  return commentsByPost[postId] ?? getExtraDiscoveryComments(postId);
}

export function getDemoCommentCount(postId: string): number {
  return getDemoCommentsForPost(postId).length;
}

const seededCommentsById = new Map<string, PostComment>();

function indexSeededComments(comments: readonly PostComment[]) {
  for (const comment of comments) {
    seededCommentsById.set(comment.id, comment);
  }
}

for (const comments of Object.values(commentsByPost)) {
  indexSeededComments(comments);
}
for (const post of extraDiscoveryPosts) {
  const seed = getExtraDiscoverySeed(post.id);
  if (!seed || seed.commentCount < 1) {
    continue;
  }
  indexSeededComments(getExtraDiscoveryComments(post.id));
}

/** A comment from the demo fixtures, or undefined for a comment written in this session. */
export function getSeededComment(commentId: string): PostComment | undefined {
  return seededCommentsById.get(commentId);
}

export type CommentOverrides = {
  added: Record<string, PostComment[]>;
  edited: Record<string, string>;
  deleted: Record<string, true>;
};

export function createCommentOverrides(): CommentOverrides {
  return { added: {}, edited: {}, deleted: {} };
}

/** Comments this account posted in this session. Edits are not counted again. */
export function countAddedCommentsByUser(overrides: CommentOverrides, userId: string) {
  let count = 0;

  for (const comments of Object.values(overrides.added)) {
    for (const comment of comments) {
      if (comment.userId === userId && !overrides.deleted[comment.id]) {
        count += 1;
      }
    }
  }

  return count;
}

/**
 * The comments for a post with this session's additions, edits and deletions
 * applied. Seeded fixtures are never changed, so the same overrides always
 * produce the same thread.
 */
export function getCommentsWithOverrides(
  postId: string,
  overrides: CommentOverrides
): readonly PostComment[] {
  const seeded = getDemoCommentsForPost(postId);
  const added = overrides.added[postId];
  const base = added?.length ? [...seeded, ...added] : seeded;
  const hasEdits = Object.keys(overrides.edited).length > 0;
  const hasDeleted = Object.keys(overrides.deleted).length > 0;

  if (!hasEdits && !hasDeleted) {
    return base;
  }

  const comments: PostComment[] = [];

  for (const comment of base) {
    if (overrides.deleted[comment.id]) {
      continue;
    }

    const edited = overrides.edited[comment.id];
    comments.push(
      edited !== undefined && edited !== comment.text
        ? { ...comment, text: edited }
        : comment
    );
  }

  return comments;
}

/** A seeded or session-added comment that has not been deleted. */
export function findCommentWithOverrides(
  commentId: string,
  overrides: CommentOverrides
): PostComment | undefined {
  if (overrides.deleted[commentId]) {
    return undefined;
  }

  const seeded = getSeededComment(commentId);
  if (seeded) {
    return seeded;
  }

  for (const comments of Object.values(overrides.added)) {
    const found = comments.find((comment) => comment.id === commentId);
    if (found) {
      return found;
    }
  }

  return undefined;
}
