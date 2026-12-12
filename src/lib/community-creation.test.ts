import { describe, expect, it } from "vitest";
import type { CommunityCard } from "./communities";
import {
  createUniqueCommunitySlug,
  findExactCommunityMatch,
  findSimilarCommunities,
  normalizeCommunityName,
  parseCommunityTags,
  slugifyCommunityName,
  validateCommunityDraft
} from "./community-creation";

const communities: CommunityCard[] = [
  {
    id: "comm-1",
    slug: "calm-communities",
    name: "Calm Communities",
    description: "Slow, thoughtful conversation.",
    visibility: "public",
    members: 2043,
    verifiedOnly: false,
    moderatorCount: 3,
    tags: ["wellbeing", "slow living", "support"]
  },
  {
    id: "comm-2",
    slug: "verified-circle",
    name: "Verified Circle",
    description: "A trusted space.",
    visibility: "restricted",
    members: 873,
    verifiedOnly: true,
    moderatorCount: 2,
    tags: ["verified", "safe spaces", "trust"]
  },
  {
    id: "comm-3",
    slug: "makers-lab",
    name: "Makers Lab",
    description: "Builds and prototypes.",
    visibility: "public",
    members: 1512,
    verifiedOnly: false,
    moderatorCount: 3,
    tags: ["creativity", "projects", "learning"]
  }
];

describe("community names", () => {
  it("normalizes case, accents, punctuation and spacing", () => {
    expect(normalizeCommunityName("  Café & Makers! ")).toBe("cafe and makers");
    expect(slugifyCommunityName("Café & Makers!")).toBe("cafe-and-makers");
  });

  it("finds exact duplicates regardless of punctuation or case", () => {
    expect(findExactCommunityMatch("  calm COMMUNITIES ", communities)?.slug).toBe(
      "calm-communities"
    );
    expect(findExactCommunityMatch("Calm-Communities!", communities)?.slug).toBe(
      "calm-communities"
    );
    expect(findExactCommunityMatch("Maker's Lab", communities)?.slug).toBe("makers-lab");
  });

  it("does not call a similar name an exact duplicate", () => {
    expect(findExactCommunityMatch("Calm Community", communities)).toBeNull();
    expect(findExactCommunityMatch("Makers Workshop", communities)).toBeNull();
  });

  it("keeps slugs unique when two different names collapse to one slug", () => {
    expect(createUniqueCommunitySlug("Calm Communities", communities)).toBe(
      "calm-communities-2"
    );
    expect(createUniqueCommunitySlug("Night Sky Photos", communities)).toBe(
      "night-sky-photos"
    );
  });
});

describe("similar communities", () => {
  it("flags a name that is one letter away", () => {
    const matches = findSimilarCommunities(
      { name: "Calm Communitie", tags: [] },
      communities
    );

    expect(matches).toHaveLength(1);
    expect(matches[0].community.slug).toBe("calm-communities");
    expect(matches[0].reasons.join(" ")).toContain("very close");
  });

  it("flags a name that contains an existing name", () => {
    const matches = findSimilarCommunities(
      { name: "Makers Lab Studio", tags: [] },
      communities
    );

    expect(matches[0].community.slug).toBe("makers-lab");
  });

  it("flags shared topics even when the names are different", () => {
    const matches = findSimilarCommunities(
      { name: "Quiet Corners", tags: ["slow living", "wellbeing"] },
      communities
    );

    expect(matches.map((match) => match.community.slug)).toContain("calm-communities");
    expect(matches[0].reasons.join(" ")).toContain("slow");
  });

  it("ignores generic container words", () => {
    expect(
      findSimilarCommunities({ name: "Local Club", tags: [] }, communities)
    ).toEqual([]);
  });

  it("leaves unrelated names alone", () => {
    expect(
      findSimilarCommunities(
        { name: "Night Sky Photos", tags: ["astronomy", "photography"] },
        communities
      )
    ).toEqual([]);
  });

  it("sorts the strongest match first", () => {
    const matches = findSimilarCommunities(
      { name: "Calm Makers Lab", tags: ["learning"] },
      communities
    );

    expect(matches[0].community.slug).toBe("makers-lab");
    expect(matches.map((match) => match.community.slug)).toContain("calm-communities");
  });
});

describe("community draft validation", () => {
  it("accepts a complete draft", () => {
    expect(
      validateCommunityDraft({
        name: "Night Sky Photos",
        description: "A place to share night photography.",
        tags: ["photography"]
      })
    ).toEqual({});
  });

  it("requires a real name and description", () => {
    expect(validateCommunityDraft({ name: "Ab", description: "Too short", tags: [] })).toEqual({
      name: "Use at least 3 characters for the name.",
      description: "Write at least 12 characters."
    });
  });

  it("rejects a name with no letters or numbers", () => {
    expect(
      validateCommunityDraft({
        name: "☾ ☾ ☾",
        description: "A place for quiet night talks.",
        tags: []
      }).name
    ).toBe("Use at least one letter or number in the name.");
  });
});

describe("community topics", () => {
  it("parses, cleans and deduplicates comma-separated topics", () => {
    expect(parseCommunityTags(" #Wellbeing, slow living, wellbeing, , #support ")).toEqual([
      "wellbeing",
      "slow living",
      "support"
    ]);
  });

  it("stops at six topics", () => {
    expect(
      parseCommunityTags("one, two, three, four, five, six, seven")
    ).toEqual(["one", "two", "three", "four", "five", "six"]);
  });
});
