import { describe, expect, it } from "vitest";
import {
  canAccessProfile,
  canInteractWithUser,
  filterPostsForViewer,
  getChronologicalFollowingFeed,
  isBlockedPair,
  isHiddenFromUnverifiedViewer,
  isInViewerFollowingFeed,
  canViewPostForViewer
} from "./social-rules";

describe("social access rules", () => {
  it("blocks complete isolation between users", () => {
    expect(
      isBlockedPair("user-1", "user-2", new Set(["user-1:user-2"]))
    ).toBe(true);
    expect(
      isBlockedPair("user-2", "user-1", new Set(["user-1:user-2"]))
    ).toBe(true);
    expect(
      isBlockedPair("user-1", "user-3", new Set(["user-1:user-2"]))
    ).toBe(false);
  });

  it("prevents blocked users from seeing each other profiles", () => {
    const blocks = new Set(["user-1:user-2"]);

    expect(canAccessProfile("user-1", "user-2", blocks)).toBe(false);
    expect(canAccessProfile("user-2", "user-1", blocks)).toBe(false);
  });

  it("applies verified-only interaction controls", () => {
    expect(
      canInteractWithUser(
        { id: "viewer-1", verified: false },
        { id: "target-1", verified: true },
        "verified-only",
        new Set()
      )
    ).toBe(false);

    expect(
      canInteractWithUser(
        { id: "viewer-1", verified: true },
        { id: "target-1", verified: true },
        "verified-only",
        new Set()
      )
    ).toBe(true);
  });

  it("requires a follower relationship for followers-only interactions", () => {
    const targetFollowers = new Set(["follower-1"]);

    expect(
      canInteractWithUser(
        { id: "follower-1", verified: false },
        { id: "target-1", verified: true },
        "followers",
        new Set(),
        { targetFollowers }
      )
    ).toBe(true);

    expect(
      canInteractWithUser(
        { id: "stranger-1", verified: false },
        { id: "target-1", verified: true },
        "followers",
        new Set(),
        { targetFollowers }
      )
    ).toBe(false);

    expect(
      canInteractWithUser(
        { id: "stranger-1", verified: true },
        { id: "target-1", verified: true },
        "followers",
        new Set()
      )
    ).toBe(false);
  });

  it("requires both verification and following for verified-followers", () => {
    const targetFollowers = new Set(["follower-1"]);

    expect(
      canInteractWithUser(
        { id: "follower-1", verified: true },
        { id: "target-1", verified: true },
        "verified-followers",
        new Set(),
        { targetFollowers }
      )
    ).toBe(true);

    expect(
      canInteractWithUser(
        { id: "follower-1", verified: false },
        { id: "target-1", verified: true },
        "verified-followers",
        new Set(),
        { targetFollowers }
      )
    ).toBe(false);
  });

  it("filters posts by visibility and block states", () => {
    const posts = [
      {
        id: "post-1",
        authorId: "user-1",
        visibility: "everyone",
        createdAt: "2024-01-01T00:00:00Z",
        isAd: false
      },
      {
        id: "post-2",
        authorId: "user-2",
        visibility: "verified-only",
        createdAt: "2024-01-02T00:00:00Z",
        isAd: false
      },
      {
        id: "post-3",
        authorId: "user-3",
        visibility: "followers",
        createdAt: "2024-01-03T00:00:00Z",
        isAd: false
      }
    ] as const;

    const viewer = { id: "viewer-1", verified: false };
    const followed = new Set(["user-1", "user-3"]);
    const blocks = new Set(["user-2:viewer-1"]);

    const visible = filterPostsForViewer(posts, viewer, { followed, blocks });

    expect(visible.map((post) => post.id)).toEqual(["post-3", "post-1"]);
  });

  it("keeps the Following feed chronological and free from ads", () => {
    const posts = [
      {
        id: "older",
        authorId: "user-1",
        visibility: "everyone",
        createdAt: "2024-01-01T00:00:00Z",
        isAd: false
      },
      {
        id: "stranger",
        authorId: "user-3",
        visibility: "everyone",
        createdAt: "2024-01-02T00:00:00Z",
        isAd: false
      },
      {
        id: "ad-post",
        authorId: "user-9",
        visibility: "everyone",
        createdAt: "2024-01-04T00:00:00Z",
        isAd: true
      },
      {
        id: "newer",
        authorId: "user-2",
        visibility: "everyone",
        createdAt: "2024-01-03T00:00:00Z",
        isAd: false
      },
      {
        id: "own",
        authorId: "viewer-1",
        visibility: "everyone",
        createdAt: "2024-01-05T00:00:00Z",
        isAd: false
      }
    ] as const;

    const feed = getChronologicalFollowingFeed(posts, {
      viewerId: "viewer-1",
      followed: new Set(["user-1", "user-2"]),
      blocks: new Set(),
      viewerVerified: false,
      showVerifiedOnly: false
    });

    expect(feed.map((post) => post.id)).toEqual(["own", "newer", "older"]);
  });

  it("keeps only the viewer and followed authors in the Following feed", () => {
    const followed = new Set(["user-2"]);

    expect(isInViewerFollowingFeed({ authorId: "viewer-1" }, "viewer-1", followed)).toBe(true);
    expect(isInViewerFollowingFeed({ authorId: "user-2" }, "viewer-1", followed)).toBe(true);
    expect(isInViewerFollowingFeed({ authorId: "user-3" }, "viewer-1", followed)).toBe(false);
    expect(isInViewerFollowingFeed({ authorId: "user-2" }, null, followed)).toBe(false);
  });
});

describe("effective post visibility", () => {
  it("hides verified-only posts from unverified viewers", () => {
    expect(isHiddenFromUnverifiedViewer({ visibility: "verified-only" }, false)).toBe(true);
    expect(isHiddenFromUnverifiedViewer({ visibility: "verified-only" }, true)).toBe(false);
  });

  it("keeps a verified-only original hidden through an everyone repost", () => {
    const repost = {
      visibility: "everyone",
      originalPost: { visibility: "verified-only" }
    };

    expect(isHiddenFromUnverifiedViewer(repost, false)).toBe(true);
    expect(isHiddenFromUnverifiedViewer(repost, true)).toBe(false);
  });

  it("allows ordinary posts and reposts", () => {
    expect(isHiddenFromUnverifiedViewer({ visibility: "everyone" }, false)).toBe(false);
    expect(isHiddenFromUnverifiedViewer({
      visibility: "everyone",
      originalPost: { visibility: "everyone" }
    }, false)).toBe(false);
  });

  it("hides verified-followers posts from unverified viewers", () => {
    expect(isHiddenFromUnverifiedViewer({ visibility: "verified-followers" }, false)).toBe(true);
    expect(isHiddenFromUnverifiedViewer({ visibility: "verified-followers" }, true)).toBe(false);
  });
});

describe("viewer-owned following visibility", () => {
  const sam = { id: "sam", verified: false };

  it("hides followers-only posts from people the viewer does not follow", () => {
    const post = { visibility: "followers", authorId: "user-2" };

    expect(canViewPostForViewer(post, sam, new Set())).toBe(false);
    expect(canViewPostForViewer(post, sam, new Set(["user-2"]))).toBe(true);
    expect(canViewPostForViewer(post, null, new Set())).toBe(false);
  });

  it("keeps private posts to their author", () => {
    const post = { visibility: "private", authorId: "user-2" };

    expect(canViewPostForViewer(post, sam, new Set(["user-2"]))).toBe(false);
    expect(canViewPostForViewer(post, { id: "user-2", verified: false }, new Set())).toBe(true);
  });

  it("requires verification and following for verified-followers posts", () => {
    const post = { visibility: "verified-followers", authorId: "user-2" };

    expect(canViewPostForViewer(post, sam, new Set(["user-2"]))).toBe(false);
    expect(
      canViewPostForViewer(post, { id: "sam", verified: true }, new Set())
    ).toBe(false);
    expect(
      canViewPostForViewer(post, { id: "sam", verified: true }, new Set(["user-2"]))
    ).toBe(true);
    expect(
      canViewPostForViewer(post, { id: "user-2", verified: true }, new Set())
    ).toBe(true);
  });

  it("applies the original's visibility through a repost", () => {
    const repost = {
      visibility: "everyone",
      authorId: "user-1",
      originalPost: { visibility: "followers", authorId: "user-2" }
    };

    expect(canViewPostForViewer(repost, sam, new Set())).toBe(false);
    expect(canViewPostForViewer(repost, sam, new Set(["user-2"]))).toBe(true);
  });

  it("does not add the reposter's follower audience to a locked repost", () => {
    const repost = {
      visibility: "followers",
      authorId: "user-1",
      originalPost: { visibility: "followers", authorId: "user-2" }
    };

    expect(canViewPostForViewer(repost, sam, new Set(["user-2"]))).toBe(true);
    expect(canViewPostForViewer(repost, sam, new Set(["user-1"]))).toBe(false);
  });
});
