import { describe, expect, it } from "vitest";
import {
  filterCommunitiesBySearch,
  getCommunityHref,
  getPopularCommunityTags
} from "./communities";

describe("community links", () => {
  it("keeps pretty URLs for the seeded demo spaces", () => {
    expect(getCommunityHref("calm-communities")).toBe("/communities/calm-communities");
  });

  it("uses the client route for communities made in the browser", () => {
    expect(getCommunityHref("night-sky-photos")).toBe(
      "/communities/view?slug=night-sky-photos"
    );
  });
});

describe("community search", () => {
  const communities = [
    {
      name: "Makers Lab",
      description: "Share practical experiments and prototypes.",
      tags: ["creativity", "learning"]
    },
    {
      name: "Calm Communities",
      description: "Thoughtful, low-pressure conversation.",
      tags: ["wellbeing"]
    },
    {
      name: "Verified Circle",
      description: "A trusted space for verified participation.",
      tags: ["safe spaces"]
    }
  ];

  it("matches the name, description text, and tags", () => {
    expect(filterCommunitiesBySearch(communities, "makers")).toEqual([communities[0]]);
    expect(filterCommunitiesBySearch(communities, "LOW-PRESSURE")).toEqual([
      communities[1]
    ]);
    expect(filterCommunitiesBySearch(communities, "safe spaces")).toEqual([communities[2]]);
  });

  it("accepts a displayed tag with a leading #", () => {
    expect(filterCommunitiesBySearch(communities, "  #LEARNING ")).toEqual([communities[0]]);
  });

  it("requires every selected tag", () => {
    expect(
      filterCommunitiesBySearch(communities, "", ["creativity", "learning"])
    ).toEqual([communities[0]]);
    expect(
      filterCommunitiesBySearch(communities, "", ["creativity", "wellbeing"])
    ).toEqual([]);
  });

  it("combines the text search with selected tags", () => {
    expect(filterCommunitiesBySearch(communities, "prototypes", ["learning"])).toEqual([
      communities[0]
    ]);
    expect(
      filterCommunitiesBySearch(communities, "low-pressure", ["learning"])
    ).toEqual([]);
  });

  it("keeps every community when the search is blank", () => {
    expect(filterCommunitiesBySearch(communities, "   ")).toEqual(communities);
  });
});

describe("popular community tags", () => {
  it("ranks tags used by more communities first, then by their reach", () => {
    const communities = [
      { members: 900, tags: ["creativity", "support"] },
      { members: 300, tags: ["wellbeing", "support"] },
      { members: 50, tags: ["learning"] }
    ];

    expect(getPopularCommunityTags(communities, 3)).toEqual([
      "support",
      "creativity",
      "wellbeing"
    ]);
  });

  it("counts a tag once per community and ignores empty duplicates", () => {
    const communities = [
      { members: 5, tags: ["Wellbeing", "wellbeing", ""] },
      { members: 20, tags: ["wellbeing", "support"] },
      { members: 400, tags: ["creative"] }
    ];

    expect(getPopularCommunityTags(communities, 2)).toEqual(["wellbeing", "creative"]);
  });

  it("returns no tags when the list is empty", () => {
    expect(getPopularCommunityTags([], 6)).toEqual([]);
  });
});
