import { describe, expect, it } from "vitest";
import {
  DISCOVERY_PAGE_SIZE,
  getDiscoveryPage,
  getDiscoveryPageCount,
  mergeDiscoveryPosts
} from "./discovery-pagination";
import {
  discoveryPool,
  getPublicDiscoveryOptions,
  publicDiscoveryViewer
} from "./discovery-pool";

describe("discovery feed pagination", () => {
  const posts = [
    { id: "a", authorId: "user-2", visibility: "everyone", createdAt: "2026-08-01T00:00:00Z", isAd: false },
    { id: "b", authorId: "user-3", visibility: "everyone", createdAt: "2026-08-02T00:00:00Z", isAd: false },
    { id: "c", authorId: "user-4", visibility: "everyone", createdAt: "2026-08-03T00:00:00Z", isAd: false },
    { id: "d", authorId: "user-5", visibility: "everyone", createdAt: "2026-08-04T00:00:00Z", isAd: false },
    { id: "e", authorId: "user-6", visibility: "everyone", createdAt: "2026-08-05T00:00:00Z", isAd: false }
  ] as const;
  const viewer = { id: "viewer-1", verified: true };
  const options = {
    pageSize: 2,
    engagement: {
      a: { likes: 1, comments: 0 },
      b: { likes: 5, comments: 1 },
      c: { likes: 2, comments: 0 },
      d: { likes: 1, comments: 0 },
      e: { likes: 9, comments: 2 }
    }
  };

  it("returns ranked pages with a cursor for the next batch", () => {
    const first = getDiscoveryPage(posts, viewer, options, "1");
    expect(first.posts.map((post) => post.id)).toEqual(["e", "b"]);
    expect(first.nextCursor).toBe("2");

    const second = getDiscoveryPage(posts, viewer, options, "2");
    expect(second.posts.map((post) => post.id)).toEqual(["c", "d"]);
    expect(second.nextCursor).toBe("3");

    const third = getDiscoveryPage(posts, viewer, options, "3");
    expect(third.posts.map((post) => post.id)).toEqual(["a"]);
    expect(third.nextCursor).toBeNull();
  });

  it("reports enough pages to cover the full ranked pool", () => {
    expect(getDiscoveryPageCount(posts, viewer, options)).toBe(3);
    expect(getDiscoveryPage(posts, viewer, options, "99")).toEqual({
      posts: [],
      nextCursor: null
    });
    expect(getDiscoveryPage(posts, viewer, options, "nope").posts.map((post) => post.id)).toEqual([
      "e",
      "b"
    ]);
  });

  it("removes duplicate posts when a later page arrives", () => {
    const first = getDiscoveryPage(posts, viewer, options, "1").posts;
    const second = getDiscoveryPage(posts, viewer, options, "2").posts;
    expect(mergeDiscoveryPosts(first, [...first, ...second]).map((post) => post.id)).toEqual([
      "e",
      "b",
      "c",
      "d"
    ]);
  });

  it("builds several static discovery pages from the scaled demo pool", () => {
    const publicOptions = {
      ...getPublicDiscoveryOptions(),
      pageSize: DISCOVERY_PAGE_SIZE
    };
    const pageCount = getDiscoveryPageCount(
      discoveryPool,
      publicDiscoveryViewer,
      publicOptions
    );
    expect(pageCount).toBeGreaterThanOrEqual(5);

    const loaded = [];
    for (let page = 1; page <= pageCount; page += 1) {
      const result = getDiscoveryPage(
        discoveryPool,
        publicDiscoveryViewer,
        publicOptions,
        String(page)
      );
      loaded.push(...result.posts);
      expect(result.nextCursor).toBe(page < pageCount ? String(page + 1) : null);
    }

    const seen = new Set(loaded.map((post) => post.id));
    expect(seen.size).toBe(loaded.length);
    expect(seen.has("discovery-extra-01")).toBe(true);
    expect(seen.has("post-4")).toBe(false);
    expect(seen.has("post-3")).toBe(false);
    expect(loaded.find((post) => post.id === "discovery-extra-01")).toMatchObject({
      discoveryScore: 3,
      likeCount: 2,
      commentCount: 1
    });
  });

  it("adds the sponsored post to Discovery when sponsored content is allowed", () => {
    const publicOptions = {
      ...getPublicDiscoveryOptions(),
      pageSize: DISCOVERY_PAGE_SIZE,
      includeSponsored: true
    };
    const pageCount = getDiscoveryPageCount(
      discoveryPool,
      publicDiscoveryViewer,
      publicOptions
    );
    const loaded = [];
    for (let page = 1; page <= pageCount; page += 1) {
      loaded.push(
        ...getDiscoveryPage(
          discoveryPool,
          publicDiscoveryViewer,
          publicOptions,
          String(page)
        ).posts
      );
    }

    expect(loaded.some((post) => post.id === "post-4" && post.isAd)).toBe(true);
    expect(loaded.filter((post) => post.id === "post-4")).toHaveLength(1);
  });
});
