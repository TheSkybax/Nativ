import { describe, expect, it } from "vitest";
import type { FeedPost } from "@/components/feed-post-card";
import { createDemoManagedCommunities } from "./community-admin";
import { demoCommunities } from "./communities";
import { getSeededCommunityFeedPosts } from "./community-posts";
import { getFollowingFeedPosts } from "./following-feed";

const communities = createDemoManagedCommunities(demoCommunities);
const identity = (post: FeedPost) => post;
const noDeletes = () => false;

function makePost(
  overrides: Partial<FeedPost> & { id: string; authorId: string }
): FeedPost {
  return {
    text: "",
    visibility: "everyone",
    createdAt: "2026-12-18T12:00:00.000Z",
    ...overrides
  };
}

function options(overrides: Partial<Parameters<typeof getFollowingFeedPosts>[1]> = {}) {
  return {
    viewer: { id: "new-user", verified: false },
    followed: new Set<string>(),
    communities,
    joinedIds: new Set<string>(),
    resolvePost: identity,
    isDeleted: noDeletes,
    ...overrides
  };
}

describe("Following feed distribution", () => {
  it("applies the viewer's own post audience", () => {
    const posts = [
      makePost({ id: "own-public", authorId: "new-user", visibility: "everyone" }),
      makePost({ id: "own-followers", authorId: "new-user", visibility: "followers" }),
      makePost({ id: "own-private", authorId: "new-user", visibility: "private" }),
      makePost({
        id: "own-verified",
        authorId: "new-user",
        visibility: "verified-only"
      })
    ];

    expect(
      getFollowingFeedPosts(posts, options()).map((post) => post.id).sort()
    ).toEqual(["own-followers", "own-private", "own-public"]);
    expect(
      getFollowingFeedPosts(
        posts,
        options({ viewer: { id: "new-user", verified: true } })
      ).map((post) => post.id).sort()
    ).toEqual(["own-followers", "own-private", "own-public", "own-verified"]);
  });

  it("shows followed posts only when their audience allows the viewer", () => {
    const posts = [
      makePost({ id: "public", authorId: "user-2", visibility: "everyone" }),
      makePost({ id: "followers", authorId: "user-2", visibility: "followers" }),
      makePost({ id: "verified", authorId: "user-2", visibility: "verified-only" }),
      makePost({ id: "private", authorId: "user-2", visibility: "private" }),
      makePost({ id: "stranger", authorId: "user-4", visibility: "everyone" })
    ];

    expect(
      getFollowingFeedPosts(posts, options()).map((post) => post.id)
    ).toEqual([]);
    expect(
      getFollowingFeedPosts(
        posts,
        options({ followed: new Set(["user-2"]) })
      ).map((post) => post.id).sort()
    ).toEqual(["followers", "public"]);
    expect(
      getFollowingFeedPosts(
        posts,
        options({
          viewer: { id: "new-user", verified: true },
          followed: new Set(["user-2"])
        })
      ).map((post) => post.id).sort()
    ).toEqual(["followers", "public", "verified"]);
  });

  it("shows verified-followers posts only to verified followers and the author", () => {
    const posts = [
      makePost({
        id: "own-verified-followers",
        authorId: "new-user",
        visibility: "verified-followers"
      }),
      makePost({
        id: "followed-verified-followers",
        authorId: "user-2",
        visibility: "verified-followers"
      })
    ];

    expect(
      getFollowingFeedPosts(posts, options({ followed: new Set(["user-2"]) }))
        .map((post) => post.id)
    ).toEqual([]);
    expect(
      getFollowingFeedPosts(
        posts,
        options({ viewer: { id: "new-user", verified: true } })
      ).map((post) => post.id)
    ).toEqual(["own-verified-followers"]);
    expect(
      getFollowingFeedPosts(
        posts,
        options({
          viewer: { id: "new-user", verified: true },
          followed: new Set(["user-2"])
        })
      ).map((post) => post.id).sort()
    ).toEqual(["followed-verified-followers", "own-verified-followers"]);
  });

  it("shows community posts only to members of that community", () => {
    const posts = [
      makePost({
        id: "community-public",
        authorId: "user-2",
        communityId: "comm-1"
      }),
      makePost({
        id: "community-private",
        authorId: "user-1",
        communityId: "comm-private"
      })
    ];
    const privateCommunity = {
      ...communities[0],
      id: "comm-private",
      visibility: "private" as const
    };
    const withPrivate = [...communities, privateCommunity];

    expect(
      getFollowingFeedPosts(
        posts,
        options({
          followed: new Set(["user-2"]),
          communities: withPrivate
        })
      ).map((post) => post.id)
    ).toEqual([]);

    expect(
      getFollowingFeedPosts(
        posts,
        options({
          followed: new Set(["user-2"]),
          communities: withPrivate,
          joinedIds: new Set(["comm-1"])
        })
      ).map((post) => post.id)
    ).toEqual(["community-public"]);

    expect(
      getFollowingFeedPosts(
        posts,
        options({
          followed: new Set(["user-2"]),
          communities: withPrivate,
          joinedIds: new Set(["comm-private"])
        })
      ).map((post) => post.id)
    ).toEqual(["community-private"]);
  });

  it("hides the verified-only seeded Makers Lab post from unverified members", () => {
    const seeded = getSeededCommunityFeedPosts(communities);

    expect(
      getFollowingFeedPosts(
        seeded,
        options({ viewer: { id: "new-user", verified: false }, joinedIds: new Set(["comm-3"]) })
      ).map((post) => post.id).sort()
    ).toEqual(["community-post-3"]);
    expect(
      getFollowingFeedPosts(
        seeded,
        options({ viewer: { id: "new-user", verified: true }, joinedIds: new Set(["comm-3"]) })
      ).map((post) => post.id).sort()
    ).toEqual(["community-post-3", "post-3"]);
  });

  it("hides a community from Following when the viewer is blocked with its owner", () => {
    const posts = [
      makePost({
        id: "community-public",
        authorId: "user-4",
        communityId: "comm-1"
      })
    ];

    expect(
      getFollowingFeedPosts(
        posts,
        options({
          joinedIds: new Set(["comm-1"]),
          blocks: new Set(["new-user:user-1"])
        })
      ).map((post) => post.id)
    ).toEqual([]);
  });

  it("hides a blocked moderator's community post in Following", () => {
    const posts = [
      makePost({
        id: "moderator-post",
        authorId: "user-2",
        communityId: "comm-3"
      })
    ];

    expect(
      getFollowingFeedPosts(
        posts,
        options({
          viewer: { id: "new-user", verified: true },
          followed: new Set(["user-2"]),
          joinedIds: new Set(["comm-3"]),
          blocks: new Set(["new-user:user-2"])
        })
      ).map((post) => post.id)
    ).toEqual([]);
  });

  it("hides blocked authors and reposts that carry their posts", () => {
    const posts = [
      makePost({ id: "blocked-author", authorId: "user-2", visibility: "everyone" }),
      makePost({
        id: "repost-of-blocked",
        authorId: "user-3",
        visibility: "everyone",
        repostedBy: { id: "user-3", displayName: "Maya H.", avatar: "MH" },
        originalPost: makePost({
          id: "original",
          authorId: "user-2",
          visibility: "everyone"
        })
      }),
      makePost({
        id: "blocked-repost",
        authorId: "user-3",
        visibility: "everyone",
        repostedBy: { id: "user-2", displayName: "Dragonfire", avatar: "DF" },
        originalPost: makePost({
          id: "other-original",
          authorId: "user-4",
          visibility: "everyone"
        })
      }),
      makePost({ id: "visible", authorId: "user-3", visibility: "everyone" })
    ];

    const feed = getFollowingFeedPosts(
      posts,
      options({
        followed: new Set(["user-2", "user-3"]),
        blocks: new Set(["new-user:user-2"])
      })
    );

    expect(feed.map((post) => post.id)).toEqual(["visible"]);
  });

  it("deduplicates candidates, keeps newest first, and removes ads and deleted posts", () => {
    const posts = [
      makePost({
        id: "older",
        authorId: "new-user",
        createdAt: "2026-12-17T12:00:00.000Z"
      }),
      makePost({
        id: "newer",
        authorId: "new-user",
        createdAt: "2026-12-18T12:00:00.000Z"
      }),
      makePost({ id: "newer", authorId: "new-user" }),
      makePost({ id: "deleted", authorId: "new-user" }),
      makePost({ id: "ad", authorId: "new-user", isAd: true })
    ];

    expect(
      getFollowingFeedPosts(
        posts,
        options({ isDeleted: (id) => id === "deleted" })
      ).map((post) => post.id)
    ).toEqual(["newer", "older"]);
  });
});
