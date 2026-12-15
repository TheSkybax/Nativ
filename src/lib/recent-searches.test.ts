import { describe, expect, it } from "vitest";
import {
  getRecentSearchTags,
  getSeededCommunitySearches,
  loadCommunityRecentSearches,
  parseRecentSearches,
  parseSearchedTags,
  recordRecentSearchTags
} from "./recent-searches";

describe("community recent tag searches", () => {
  it("uses seeded community searches when storage is empty", () => {
    const loaded = loadCommunityRecentSearches(null, 1_000_000);
    expect(getRecentSearchTags(loaded, 5)).toEqual([
      "photography",
      "community",
      "wellbeing",
      "open-source",
      "makers-lab"
    ]);
  });

  it("knows the seeded searches are ordered newest first", () => {
    const seeded = getSeededCommunitySearches(1_000_000);
    expect(seeded[0].searchedAt).toBeGreaterThan(seeded[4].searchedAt);
  });

  it("parses valid stored entries and ignores broken data", () => {
    expect(parseRecentSearches("not json")).toEqual([]);
    expect(
      parseRecentSearches(
        JSON.stringify([
          { tag: "#Photography", searchedAt: 10 },
          { tag: "community", searchedAt: 20 },
          { tag: "community", searchedAt: 15 },
          { tag: "bad tag", searchedAt: "nope" }
        ])
      )
    ).toEqual([
      { tag: "community", searchedAt: 20 },
      { tag: "photography", searchedAt: 10 }
    ]);
  });

  it("reads hashtags from a search query and normalizes them", () => {
    expect(parseSearchedTags("photo #Community-Builders #community")).toEqual([
      "community-builders",
      "community"
    ]);
    expect(parseSearchedTags("plain words")).toEqual([]);
  });

  it("moves a searched tag to the top and keeps recent tags unique", () => {
    const entries = loadCommunityRecentSearches(null, 100_000);
    const next = recordRecentSearchTags(entries, ["wellbeing", "art"], 200_000);

    expect(getRecentSearchTags(next, 3)).toEqual(["wellbeing", "art", "photography"]);
    expect(new Set(next.map((entry) => entry.tag)).size).toBe(next.length);
  });

  it("merges stored searches ahead of missing seeded community searches", () => {
    const stored = JSON.stringify([{ tag: "art", searchedAt: 500_000 }]);
    const loaded = loadCommunityRecentSearches(stored, 1_000_000);
    expect(getRecentSearchTags(loaded, 2)).toEqual(["art", "photography"]);
  });
});
