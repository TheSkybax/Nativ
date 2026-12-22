import { describe, expect, it } from "vitest";
import { buildDiscoveryFeed } from "./discovery-rules";

describe("discovery trending ranking", () => {
  it("ranks posts by likes plus comments and puts newer posts first on ties", () => {
    const posts = [
      {
        id: "older-tied",
        authorId: "user-3",
        visibility: "everyone",
        createdAt: "2026-08-10T09:00:00Z",
        isAd: false,
        text: "Older post with seven interactions.",
        tags: ["community"]
      },
      {
        id: "newer-tied",
        authorId: "user-4",
        visibility: "everyone",
        createdAt: "2026-08-18T09:00:00Z",
        isAd: false,
        text: "Newer post with seven interactions.",
        tags: ["art"]
      },
      {
        id: "most-popular",
        authorId: "user-5",
        visibility: "everyone",
        createdAt: "2026-08-01T09:00:00Z",
        isAd: false,
        text: "Most liked and commented post.",
        tags: ["makers-lab"]
      },
      {
        id: "low-engagement",
        authorId: "user-6",
        visibility: "everyone",
        createdAt: "2026-08-20T09:00:00Z",
        isAd: false,
        text: "Newest post with only one interaction.",
        tags: ["technology"]
      },
      {
        id: "post-ad",
        authorId: "ad-mosaic",
        visibility: "everyone",
        createdAt: "2026-08-21T09:00:00Z",
        isAd: true,
        text: "Sponsored post.",
        tags: ["productivity"]
      }
    ] as const;

    const discovery = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: true },
      {
        limit: 10,
        engagement: {
          "older-tied": { likes: 5, comments: 2 },
          "newer-tied": { likes: 6, comments: 1 },
          "most-popular": { likes: 12, comments: 4 },
          "low-engagement": { likes: 1, comments: 0 },
          "post-ad": { likes: 50, comments: 50 }
        }
      }
    );

    expect(discovery.map((post) => post.id)).toEqual([
      "most-popular",
      "newer-tied",
      "older-tied",
      "low-engagement"
    ]);
    expect(discovery[0]).toMatchObject({
      discoveryScore: 16,
      likeCount: 12,
      commentCount: 4
    });
  });

  it("shows sponsored posts only when the viewer allows sponsored content", () => {
    const posts = [
      {
        id: "post-organic",
        authorId: "user-2",
        visibility: "everyone",
        createdAt: "2026-08-18T08:00:00Z",
        isAd: false,
        text: "A regular post."
      },
      {
        id: "post-sponsored",
        authorId: "ad-mosaic",
        visibility: "everyone",
        createdAt: "2026-08-19T08:00:00Z",
        isAd: true,
        text: "A sponsored post."
      }
    ] as const;
    const options = {
      limit: 10,
      engagement: {
        "post-organic": { likes: 1, comments: 0 },
        "post-sponsored": { likes: 9, comments: 0 }
      }
    };

    const withoutSponsored = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: false },
      options
    );
    expect(withoutSponsored.map((post) => post.id)).toEqual(["post-organic"]);

    const withSponsored = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: false },
      { ...options, includeSponsored: true }
    );
    expect(withSponsored.map((post) => post.id)).toEqual([
      "post-sponsored",
      "post-organic"
    ]);
  });

  it("filters own, blocked, private, followers-only, and verified-only posts", () => {
    const posts = [
      {
        id: "post-private",
        authorId: "user-4",
        visibility: "private",
        createdAt: "2026-08-18T11:00:00Z",
        isAd: false,
        text: "Only visible to the author."
      },
      {
        id: "post-blocked",
        authorId: "user-5",
        visibility: "everyone",
        createdAt: "2026-08-17T11:00:00Z",
        isAd: false,
        text: "Blocked user content."
      },
      {
        id: "post-followers",
        authorId: "user-6",
        visibility: "followers",
        createdAt: "2026-08-18T09:00:00Z",
        isAd: false,
        text: "Followers only."
      },
      {
        id: "post-verified",
        authorId: "user-3",
        visibility: "verified-only",
        createdAt: "2026-08-18T10:00:00Z",
        isAd: false,
        text: "Verified accounts only."
      },
      {
        id: "post-own",
        authorId: "viewer-1",
        visibility: "everyone",
        createdAt: "2026-08-18T12:00:00Z",
        isAd: false,
        text: "The viewer's own post."
      },
      {
        id: "post-visible",
        authorId: "user-2",
        visibility: "everyone",
        createdAt: "2026-08-18T08:00:00Z",
        isAd: false,
        text: "Thoughtful ways to design kinder online spaces."
      }
    ] as const;

    const discovery = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: false },
      {
        followed: new Set(["user-2"]),
        blocks: new Set(["user-5:viewer-1"]),
        limit: 10
      }
    );

    expect(discovery.map((post) => post.id)).toEqual(["post-visible"]);
  });

  it("ranks allowed viewer reposts by engagement instead of pinning them on top", () => {
    const posts = [
      {
        id: "viewer-repost",
        authorId: "viewer-1",
        visibility: "everyone",
        createdAt: "2026-08-20T09:00:00Z",
        isAd: false,
        text: "A fresh repost with no interactions yet.",
        tags: []
      },
      {
        id: "popular-post",
        authorId: "user-2",
        visibility: "everyone",
        createdAt: "2026-08-01T09:00:00Z",
        isAd: false,
        text: "A popular post.",
        tags: []
      },
      {
        id: "viewer-own-post",
        authorId: "viewer-1",
        visibility: "everyone",
        createdAt: "2026-08-21T09:00:00Z",
        isAd: false,
        text: "The viewer's own original post.",
        tags: []
      }
    ] as const;

    const discovery = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: true },
      {
        limit: 10,
        engagement: {
          "viewer-repost": { likes: 0, comments: 0 },
          "popular-post": { likes: 5, comments: 1 },
          "viewer-own-post": { likes: 99, comments: 99 }
        },
        allowedOwnPostIds: new Set(["viewer-repost"])
      }
    );

    expect(discovery.map((post) => post.id)).toEqual(["popular-post", "viewer-repost"]);
  });

  it("keeps community posts and their reposts out of discovery", () => {
    const posts = [
      {
        id: "community-post",
        authorId: "viewer-1",
        visibility: "everyone",
        communityId: "comm-1",
        createdAt: "2026-08-20T09:00:00Z",
        isAd: false,
        text: "Community only."
      },
      {
        id: "community-repost",
        authorId: "viewer-1",
        visibility: "everyone",
        createdAt: "2026-08-21T09:00:00Z",
        isAd: false,
        text: "Repost of a community post.",
        originalPost: {
          id: "community-original",
          authorId: "user-2",
          visibility: "everyone",
          communityId: "comm-3",
          createdAt: "2026-08-19T09:00:00Z",
          text: "From a community."
        }
      },
      {
        id: "public-post",
        authorId: "user-2",
        visibility: "everyone",
        createdAt: "2026-08-18T09:00:00Z",
        isAd: false,
        text: "Public post."
      }
    ] as const;

    const discovery = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: true },
      {
        followed: new Set(["user-2"]),
        limit: 10,
        allowedOwnPostIds: new Set(["community-post", "community-repost"])
      }
    );

    expect(discovery.map((post) => post.id)).toEqual(["public-post"]);
  });

  it("applies every audience rule to the viewer's own posts", () => {
    const posts = [
      {
        id: "own-followers",
        authorId: "viewer-1",
        visibility: "followers",
        createdAt: "2026-08-20T09:00:00Z",
        isAd: false,
        text: "For my followers."
      },
      {
        id: "own-verified",
        authorId: "viewer-1",
        visibility: "verified-only",
        createdAt: "2026-08-21T09:00:00Z",
        isAd: false,
        text: "For verified accounts."
      },
      {
        id: "own-private",
        authorId: "viewer-1",
        visibility: "private",
        createdAt: "2026-08-22T09:00:00Z",
        isAd: false,
        text: "Only me."
      },
      {
        id: "followed-verified-followers",
        authorId: "user-2",
        visibility: "verified-followers",
        createdAt: "2026-08-19T09:00:00Z",
        isAd: false,
        text: "For verified followers."
      },
      {
        id: "unfollowed-followers",
        authorId: "user-3",
        visibility: "followers",
        createdAt: "2026-08-18T09:00:00Z",
        isAd: false,
        text: "For followers of user-3."
      }
    ] as const;
    const options = {
      followed: new Set(["user-2"]),
      limit: 10,
      allowedOwnPostIds: new Set(["own-followers", "own-verified", "own-private"])
    };

    const verified = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: true },
      options
    );
    expect(verified.map((post) => post.id)).toEqual([
      "own-verified",
      "own-followers",
      "followed-verified-followers"
    ]);

    const unverified = buildDiscoveryFeed(
      posts,
      { id: "viewer-1", verified: false },
      options
    );
    expect(unverified.map((post) => post.id)).toEqual(["own-followers"]);
  });
});
