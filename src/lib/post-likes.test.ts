import { describe, expect, it } from "vitest";
import {
  getDemoLikersForPost,
  getLikerProfileHref,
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

  it("links only accounts with a profile page, plus the viewer", () => {
    const likers = getDemoLikersForPost("post-1");
    const demoAccount = likers.find((entry) => entry.hasProfile);
    const communityAccount = likers.find((entry) => !entry.hasProfile);

    expect(demoAccount).toBeDefined();
    expect(communityAccount).toBeDefined();
    expect(getLikerProfileHref(demoAccount!, null)).toBe(
      `/profile?user=${demoAccount!.userId}`
    );
    expect(getLikerProfileHref(communityAccount!, null)).toBeNull();
    expect(getLikerProfileHref(communityAccount!, communityAccount!.userId)).toBe(
      `/profile?user=${communityAccount!.userId}`
    );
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
