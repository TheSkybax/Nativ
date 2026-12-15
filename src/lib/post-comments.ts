import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoUsers } from "./demo-data";
import { getExtraDiscoverySeed } from "./discovery-seed-posts";

export type PostComment = {
  id: string;
  userId: string;
  displayName: string;
  avatar: string;
  text: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
};

const commentsByPost: Record<string, readonly PostComment[]> = {
  "post-1": [
    { id: "comment-1", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "That's actually really interesting.", verified: false },
    { id: "comment-2", userId: "user-3", displayName: "Horizon", avatar: "HO", text: "I was thinking the exact same thing.", verified: true, verificationType: "standard" }
  ],
  "post-2": [
    { id: "comment-3", userId: "user-3", displayName: "Horizon", avatar: "HO", text: "That sounds like a great reset.", verified: true, verificationType: "standard" }
  ],
  "post-3": [
    { id: "comment-4", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "Clear rules make such a difference.", verified: false },
    { id: "comment-5", userId: "user-1", displayName: "Calvin M.", avatar: "CM", text: "Exactly. Trust needs something people can see.", verified: true, verificationType: "founder" }
  ],
  // Discovery posts are readable while signed out, so the first card needs a
  // thread guests can open and read without taking any action.
  "discovery-post-1": [
    { id: "comment-6", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "The old market is such a good place to shoot.", verified: false },
    { id: "comment-7", userId: "user-3", displayName: "Horizon", avatar: "HO", text: "Six frames is a good constraint. I want to see the set.", verified: true, verificationType: "standard" }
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
