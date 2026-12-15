import { describe, expect, it } from "vitest";
import { filterPostsBySearch, matchesPostSearch, type SearchablePost } from "./post-search";

const posts: SearchablePost[] = [
  {
    text: "A photo walk through the old market.",
    tags: ["photography", "community"],
    author: { displayName: "Field Notes", username: "fieldnotes" }
  },
  {
    text: "Sharing works in progress.",
    tags: ["makers-lab", "art", "community"],
    author: { displayName: "Studio North" }
  },
  {
    text: "A small open-source tool.",
    tags: ["technology", "open-source"]
  }
];

describe("post search", () => {
  it("shows every post for an empty or blank query", () => {
    expect(filterPostsBySearch(posts, "")).toHaveLength(3);
    expect(filterPostsBySearch(posts, "   ")).toHaveLength(3);
  });

  it("matches words in post text, tags, and author names", () => {
    expect(filterPostsBySearch(posts, "MARKET").map((post) => post.text)).toEqual([posts[0].text]);
    expect(filterPostsBySearch(posts, "studio").map((post) => post.text)).toEqual([posts[1].text]);
    expect(filterPostsBySearch(posts, "makers").map((post) => post.text)).toEqual([posts[1].text]);
  });

  it("requires every word in a multi-word query to match", () => {
    expect(filterPostsBySearch(posts, "photo market")).toHaveLength(1);
    expect(filterPostsBySearch(posts, "photo tool")).toHaveLength(0);
  });

  it("filters by an exact hashtag and ignores case", () => {
    expect(filterPostsBySearch(posts, "#COMMUNITY").map((post) => post.text)).toEqual([
      posts[0].text,
      posts[1].text
    ]);
    expect(filterPostsBySearch(posts, "#comm")).toHaveLength(0);
    expect(filterPostsBySearch(posts, "#slow-living")).toHaveLength(0);
  });

  it("combines hashtag and text terms", () => {
    expect(filterPostsBySearch(posts, "#community studio")).toHaveLength(1);
  });

  it("matches hashtags written inside post text", () => {
    const post = { text: "Join us at #Community-Builders today" };
    expect(matchesPostSearch(post, "#community-builders")).toBe(true);
    expect(matchesPostSearch(post, "#community")).toBe(false);
  });

  it("matches hashtags and words inside a repost's original post", () => {
    const repost: SearchablePost = {
      text: "Worth a look",
      originalPost: {
        text: "A photo walk through the old market.",
        tags: ["photography"]
      }
    };
    expect(matchesPostSearch(repost, "#photography")).toBe(true);
    expect(matchesPostSearch(repost, "market")).toBe(true);
    expect(matchesPostSearch(repost, "#technology")).toBe(false);
  });
});
