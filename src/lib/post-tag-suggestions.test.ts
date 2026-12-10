import { describe, expect, it } from "vitest";
import {
  getPopularTagSuggestions,
  getTagSuggestions,
  maxPostTagLength,
  normalizePostTag,
  parsePostTags
} from "./post-tag-suggestions";

describe("popular post tag suggestions", () => {
  it("ranks popular tags that match words in the post", () => {
    expect(getPopularTagSuggestions("A photo walk through the market with six frames and a good conversation.")).toEqual([
      "photography",
      "community"
    ]);
  });

  it("does not suggest unrelated tags", () => {
    expect(getPopularTagSuggestions("A quiet weekend reading at home.")).toEqual([]);
  });

  it("respects the maximum suggestion count", () => {
    expect(getPopularTagSuggestions("A creative photography community project with local open source tools and design.", 3))
      .toHaveLength(3);
  });

  it("suggests tags that people used on similar posts", () => {
    const relatedPosts = [
      { text: "Long walks with a camera on quiet streets.", tags: ["photography", "slow-living"] },
      { text: "A new coffee grinder for the kitchen.", tags: ["kitchen"] }
    ];

    expect(getPopularTagSuggestions("A long walk with my camera", 5, relatedPosts))
      .toEqual(["photography", "slow-living"]);
  });

  it("lets a well-matched post add tags next to keyword tags", () => {
    const relatedPosts = [
      { text: "A photo walk in the old market district.", tags: ["photography", "local-groups"] }
    ];

    const suggestions = getPopularTagSuggestions("A photo walk in the old market district.", 5, relatedPosts);

    expect(suggestions[0]).toBe("photography");
    expect(suggestions).toContain("local-groups");
  });

  it("marks which suggestions came from similar posts", () => {
    const relatedPosts = [
      { text: "A photo walk in the old market district.", tags: ["photography", "local-groups"] }
    ];

    expect(getTagSuggestions("A photo walk in the old market district.", 5, relatedPosts)).toEqual([
      { tag: "photography", fromSimilarPosts: true },
      { tag: "local-groups", fromSimilarPosts: true }
    ]);
  });

  it("marks keyword-only suggestions as not coming from similar posts", () => {
    expect(getTagSuggestions("A camera in the window", 5)).toEqual([
      { tag: "photography", fromSimilarPosts: false }
    ]);
  });

  it("ignores posts that share only filler words", () => {
    const relatedPosts = [
      { text: "This is the post with about it.", tags: ["noise"] }
    ];

    expect(getPopularTagSuggestions("This is the post with about it.", 5, relatedPosts)).not.toContain("noise");
  });
});

describe("post tag input", () => {
  it("turns typed text into stored tags", () => {
    expect(normalizePostTag("  #Local Groups ")).toBe("local-groups");
    expect(normalizePostTag("##")).toBe("");
  });

  it("caps very long tags", () => {
    expect(normalizePostTag("x".repeat(80))).toHaveLength(maxPostTagLength);
    const spaced = normalizePostTag("a ".repeat(40));
    expect(spaced.length).toBeGreaterThan(0);
    expect(spaced.length).toBeLessThanOrEqual(maxPostTagLength);
  });

  it("reads a comma-separated field into unique tags", () => {
    expect(parsePostTags(" #Photography, local groups ,, photography ")).toEqual(["photography", "local-groups"]);
  });
});
