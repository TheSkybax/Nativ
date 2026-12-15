import { describe, expect, it } from "vitest";
import { getExploreTopics, getTrendingTags, type TrendingPost } from "./trending";

describe("trending topics", () => {
  it("pulls a short key phrase from each popular post and links it to that post", () => {
    const posts: TrendingPost[] = [
      {
        id: "p1",
        text: "A photo walk through the old market district.",
        tags: ["photography"]
      },
      {
        id: "p2",
        text: "What are you making this weekend? Sharing works in progress is more interesting than waiting for perfect results.",
        tags: ["makers-lab"]
      },
      {
        id: "p3",
        text: "Sponsored post from a brand.",
        isAd: true
      }
    ];

    expect(getExploreTopics(posts, 4)).toEqual([
      { postId: "p1", label: "Photo walk" },
      { postId: "p2", label: "Works in progress" }
    ]);
  });

  it("deduplicates repeated topic phrases", () => {
    const posts: TrendingPost[] = [
      { id: "p1", text: "A photo walk through the old market.", tags: ["photography"] },
      { id: "p2", text: "A photo walk on a quiet morning.", tags: ["photography"] }
    ];

    expect(getExploreTopics(posts, 4)).toEqual([
      { postId: "p1", label: "Photo walk" }
    ]);
  });

  it("ranks hashtags from the most popular posts and includes reposted originals", () => {
    const posts: TrendingPost[] = [
      { id: "p1", tags: ["community", "verified"] },
      { id: "p2", tags: ["photography", "community"] },
      {
        id: "p3",
        originalPost: { id: "original", tags: ["photography", "art"] }
      },
      { id: "p4", tags: ["makers-lab", "art"] },
      { id: "ad", isAd: true, tags: ["art", "art", "art"] }
    ];

    expect(getTrendingTags(posts, 4)).toEqual([
      "community",
      "photography",
      "verified",
      "art"
    ]);
  });

  it("keeps trending tags stable when lower-ranked pages are appended", () => {
    const top: TrendingPost[] = [
      { id: "p1", tags: ["community", "verified"] },
      { id: "p2", tags: ["photography", "community"] },
      { id: "p3", tags: ["wellbeing", "community"] },
      { id: "p4", tags: ["makers-lab", "art"] }
    ];
    const later: TrendingPost[] = [
      { id: "p5", tags: ["later-tag", "other-tag"] },
      { id: "p6", tags: ["later-tag", "other-tag"] },
      { id: "p7", tags: ["later-tag", "other-tag"] }
    ];

    expect(getTrendingTags([...top, ...later], 4)).toEqual(getTrendingTags(top, 4));
  });
});
