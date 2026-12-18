import { describe, expect, it } from "vitest";
import { demoDiscoveryPosts, demoPosts } from "./demo-data";
import { extraDiscoveryPosts } from "./discovery-seed-posts";
import {
  getDemoCommentLikeCount,
  getDemoLikeCount,
  getDemoLikersForComment,
  getDemoLikersForPost,
  isOwnLikeTarget,
  sortLikersByRelevance,
  toggleLiker,
  type LikeAccount
} from "./post-likes";

function liker(userId: string, likedAt: string): LikeAccount {
  return {
    userId,
    displayName: userId,
    username: userId,
    avatar: userId.slice(0, 2).toUpperCase(),
    likedAt
  };
}

describe("post likes", () => {
  it("gives new local posts no default likes", () => {
    expect(getDemoLikersForPost("local-123")).toEqual([]);
    expect(getDemoLikersForPost("repost-post-1")).toEqual([]);
  });

  it("gives seeded posts a unique list of likers", () => {
    const likers = getDemoLikersForPost("post-1");

    expect(likers.length).toBeGreaterThan(10);
    expect(new Set(likers.map((entry) => entry.userId)).size).toBe(likers.length);
  });

  it("gives seeded posts likes without the post author", () => {
    const seededPosts = [
      ...demoPosts,
      ...demoDiscoveryPosts,
      ...extraDiscoveryPosts
    ].filter((post) => getDemoLikeCount(post.id) > 0);

    expect(seededPosts.length).toBeGreaterThan(0);
    for (const post of seededPosts) {
      const likers = getDemoLikersForPost(post.id);
      expect(likers.some((entry) => entry.userId === post.authorId)).toBe(false);
      expect(new Set(likers.map((entry) => entry.userId)).size).toBe(likers.length);
    }
    expect(getDemoLikersForPost("post-1").length).toBe(
      getDemoLikeCount("post-1")
    );
  });

  it("gives seeded comments likes without the comment author", () => {
    // comment-2 is written by user-3; comment-5 is written by user-1.
    const seeded = getDemoLikersForComment("comment-2");
    expect(seeded.length).toBe(getDemoCommentLikeCount("comment-2"));
    expect(seeded.some((entry) => entry.userId === "user-3")).toBe(false);
    expect(new Set(seeded.map((entry) => entry.userId)).size).toBe(seeded.length);
    expect(seeded.every((entry) => entry.likedAt)).toBe(true);

    const founderComment = getDemoLikersForComment("comment-5");
    expect(founderComment.length).toBe(6);
    expect(founderComment.some((entry) => entry.userId === "user-1")).toBe(false);

    const extraComment = getDemoLikersForComment("discovery-extra-01-seed-comment-1");
    expect(extraComment.length).toBe(getDemoCommentLikeCount("discovery-extra-01-seed-comment-1"));
    expect(extraComment.length).toBeGreaterThan(0);
  });

  it("gives new comments no default likes", () => {
    expect(getDemoLikersForComment("comment-1797312227683-0")).toEqual([]);
    expect(getDemoCommentLikeCount("comment-1797312227683-0")).toBe(0);
  });

  it("blocks liking a viewer's own posts and comments", () => {
    expect(isOwnLikeTarget("user-1", "user-1")).toBe(true);
    expect(isOwnLikeTarget("user-1", "user-2")).toBe(false);
    expect(isOwnLikeTarget(null, "user-1")).toBe(false);
    expect(isOwnLikeTarget(undefined, "user-1")).toBe(false);
    expect(isOwnLikeTarget("user-1", undefined)).toBe(false);
  });

  it("adds a like to the top and removes it again", () => {
    const first = liker("viewer-1", "2026-12-09T12:00:00Z");
    const other = liker("other-1", "2026-12-08T12:00:00Z");

    const liked = toggleLiker([other], first);
    expect(liked.map((entry) => entry.userId)).toEqual(["viewer-1", "other-1"]);

    const unliked = toggleLiker(liked, first);
    expect(unliked.map((entry) => entry.userId)).toEqual(["other-1"]);
  });

  it("puts followed accounts first, then the most recent likes", () => {
    const sorted = sortLikersByRelevance(
      [
        liker("older-follow", "2026-01-01T00:00:00Z"),
        liker("recent-stranger", "2026-12-09T12:00:00Z"),
        liker("older-stranger", "2026-12-08T12:00:00Z"),
        liker("recent-follow", "2026-12-01T00:00:00Z")
      ],
      new Set(["older-follow", "recent-follow"])
    );

    expect(sorted.map((entry) => entry.userId)).toEqual([
      "recent-follow",
      "older-follow",
      "recent-stranger",
      "older-stranger"
    ]);
  });
});
