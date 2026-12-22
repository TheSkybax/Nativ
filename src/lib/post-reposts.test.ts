import { describe, expect, it } from "vitest";
import type { FeedPost } from "@/components/feed-post-card";
import {
  addRepostPost,
  canRepostPost,
  createRepostPost,
  getPostAudience,
  hasDeletedPostInChain,
  hasRepostByViewer,
  isRepost,
  isRepostByViewer,
  referencesPost,
  sanitizePostUpdate
} from "./post-reposts";

const originalPost: FeedPost = {
  id: "post-1",
  authorId: "user-2",
  text: "Original post",
  createdAt: "2026-12-01T10:00:00.000Z",
  visibility: "everyone"
};

const actor = {
  id: "user-1",
  displayName: "Calvin M.",
  avatar: "CM",
  verified: true,
  verificationType: "founder" as const
};

describe("post reposts", () => {
  it("creates a repost that points at the original post", () => {
    const now = Date.parse("2026-12-01T10:00:00.000Z");
    const repost = createRepostPost(originalPost, actor, now);

    expect(repost.id).toBe(`repost-post-1-${now}`);
    expect(repost.authorId).toBe("user-1");
    expect(repost.visibility).toBe("everyone");
    expect(repost.createdAt).toBe("2026-12-01T10:00:00.000Z");
    expect(repost.repostedBy).toEqual({
      id: "user-1",
      displayName: "Calvin M.",
      avatar: "CM",
      verified: true,
      verificationType: "founder"
    });
    expect(repost.originalPost).toBe(originalPost);
  });

  it("adds quote text, emoji text, and a poll to a new repost", () => {
    const poll = {
      allowMultiple: false,
      options: [
        { id: "poll-option-1", label: "Yes" },
        { id: "poll-option-2", label: "No" }
      ]
    };

    const repost = createRepostPost(originalPost, actor, 1000, {
      text: "  Love this 😍  ",
      poll
    });
    expect(repost.text).toBe("Love this 😍");
    expect(repost.poll).toEqual(poll);
    expect(repost.contentType).toBe("poll");
    expect(repost.originalPost).toBe(originalPost);

    const added = addRepostPost([], originalPost, actor, 2000, { text: "Just text" });
    expect(added[0].text).toBe("Just text");
    expect(added[0].contentType).toBe("text");
    expect(added[0].poll).toBeUndefined();

    const pollOnly = createRepostPost(originalPost, actor, 3000, { poll });
    expect(pollOnly.text).toBeUndefined();
    expect(pollOnly.poll).toEqual(poll);
    expect(pollOnly.contentType).toBe("poll");
  });

  it("creates a plain repost when quote content is empty", () => {
    const repost = createRepostPost(originalPost, actor, 1000, {
      text: "   ",
      poll: null
    });

    expect(repost.text).toBeUndefined();
    expect(repost.poll).toBeUndefined();
    expect(repost.contentType).toBeUndefined();
  });

  it("uses the original poster's audience for the repost", () => {
    for (const visibility of ["verified-only", "followers", "verified-followers", "private"]) {
      const repost = createRepostPost({ ...originalPost, visibility }, actor, 1000);
      expect(repost.visibility).toBe(visibility);
      expect(getPostAudience({ ...repost, visibility: "everyone" })).toBe(visibility);
    }

    const followersRepost = createRepostPost({ ...originalPost, visibility: "followers" }, actor, 1000);
    const chained = createRepostPost(followersRepost, { id: "user-3", displayName: "Maya H.", avatar: "MH" }, 2000);
    expect(chained.visibility).toBe("followers");
    expect(getPostAudience(chained)).toBe("followers");
  });

  it("strips audience changes from repost updates but keeps them for normal posts", () => {
    const repost = createRepostPost({ ...originalPost, visibility: "followers" }, actor, 1000);
    expect(sanitizePostUpdate(repost, { visibility: "everyone", text: "New caption" })).toEqual({
      text: "New caption"
    });
    expect(sanitizePostUpdate(originalPost, { visibility: "everyone" })).toEqual({
      visibility: "everyone"
    });
    expect(sanitizePostUpdate(undefined, { visibility: "everyone" })).toEqual({
      visibility: "everyone"
    });
  });

  it("adds a new repost at the start of the list", () => {
    const existing: FeedPost[] = [{ ...originalPost, id: "post-0" }];
    const next = addRepostPost(existing, originalPost, actor, 1000);

    expect(next).toHaveLength(2);
    expect(next[0].originalPost).toBe(originalPost);
    expect(next[0].repostedBy?.id).toBe("user-1");
    expect(next[1]).toBe(existing[0]);
    expect(existing).toHaveLength(1);
  });

  it("ignores a second repost of the same original by the same viewer", () => {
    const first = addRepostPost([], originalPost, actor, 1000);
    const second = addRepostPost(first, originalPost, actor, 2000);

    expect(second).toBe(first);
    expect(second).toHaveLength(1);
  });

  it("blocks reposting your own posts and your own reposts", () => {
    const ownPost = { ...originalPost, id: "post-own", authorId: actor.id };
    expect(addRepostPost([], ownPost, actor, 1000)).toEqual([]);
    expect(canRepostPost(ownPost, actor.id)).toBe(false);

    const first = addRepostPost([], originalPost, actor, 1000);
    const ownAgain = addRepostPost(first, first[0], actor, 2000);
    expect(ownAgain).toBe(first);
    expect(canRepostPost(first[0], actor.id)).toBe(false);
  });

  it("allows reposting another user's repost", () => {
    const horizon = { id: "user-3", displayName: "Maya H.", avatar: "MH" };
    const horizonRepost = addRepostPost([], originalPost, horizon, 2000);
    const actorReshare = addRepostPost(horizonRepost, horizonRepost[0], actor, 3000);

    expect(horizonRepost).toHaveLength(1);
    expect(horizonRepost[0].originalPost).toBe(originalPost);
    expect(isRepost(horizonRepost[0])).toBe(true);
    expect(canRepostPost(horizonRepost[0], actor.id)).toBe(true);
    expect(actorReshare).toHaveLength(2);
    expect(actorReshare[0].originalPost).toBe(horizonRepost[0]);
  });

  it("blocks reposting another user's repost that wraps your own post", () => {
    const horizon = { id: "user-3", displayName: "Maya H.", avatar: "MH" };
    const ownPost = { ...originalPost, id: "post-own", authorId: actor.id };
    const horizonRepost = createRepostPost(ownPost, horizon, 2000);

    expect(canRepostPost(horizonRepost, actor.id)).toBe(false);
    expect(addRepostPost([], horizonRepost, actor, 3000)).toEqual([]);
    expect(canRepostPost(horizonRepost, "user-4")).toBe(true);
  });

  it("ignores reposting an ad", () => {
    const ad: FeedPost = { ...originalPost, id: "ad-1", isAd: true };
    expect(addRepostPost([], ad, actor, 1000)).toEqual([]);
    expect(canRepostPost(ad, actor.id)).toBe(false);
  });

  it("allows another viewer or another original to be reposted", () => {
    const first = addRepostPost([], originalPost, actor, 1000);
    const otherViewer = addRepostPost(
      first,
      originalPost,
      { id: "user-3", displayName: "Maya H.", avatar: "MH" },
      2000
    );
    const otherOriginal = addRepostPost(
      otherViewer,
      { ...originalPost, id: "post-2" },
      actor,
      3000
    );

    expect(otherViewer).toHaveLength(2);
    expect(otherOriginal).toHaveLength(3);
  });

  it("allows reposting the original again after the old repost is removed", () => {
    const first = addRepostPost([], originalPost, actor, 1000);
    const removed = first.filter((post) => post.id !== first[0].id);
    const again = addRepostPost(removed, originalPost, actor, 2000);

    expect(again).toHaveLength(1);
    expect(again[0].id).toBe("repost-post-1-2000");
    expect(hasRepostByViewer(again, "user-1", "post-1")).toBe(true);
  });

  it("finds a deleted post anywhere in a repost chain", () => {
    const first = addRepostPost([], originalPost, actor, 1000);
    const chained: FeedPost = { ...first[0], id: "repost-legacy", originalPost: first[0] };

    expect(referencesPost(chained, "post-1")).toBe(true);
    expect(referencesPost(chained, first[0].id)).toBe(true);
    expect(referencesPost(chained, "post-2")).toBe(false);
    expect(hasDeletedPostInChain(chained, (id) => id === "post-1")).toBe(true);
    expect(hasDeletedPostInChain(chained, (id) => id === first[0].id)).toBe(true);
    expect(hasDeletedPostInChain(chained, () => false)).toBe(false);
  });

  it("finds reposts by viewer and ignores other viewers or missing viewers", () => {
    const reposts = addRepostPost([], originalPost, actor, 1000);

    expect(hasRepostByViewer(reposts, "user-1", "post-1")).toBe(true);
    expect(hasRepostByViewer(reposts, "user-3", "post-1")).toBe(false);
    expect(hasRepostByViewer(reposts, null, "post-1")).toBe(false);
    expect(isRepostByViewer(reposts[0], "user-1")).toBe(true);
    expect(isRepostByViewer(originalPost, "user-1")).toBe(false);
  });
});
