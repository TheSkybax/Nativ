import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ProfileMusicSelection } from "./profile-music";
import {
  badgeCatalog,
  badgeEligibility,
  buildProfileCustomization,
  basicColorFamilies,
  demoBadgeThresholds,
  EARLY_MEMBER_CUTOFF_DATE,
  formatBadgeProgress,
  getBadge,
  getAccountAgeDays,
  getAccountAgeBadges,
  getBadgeRewardLabels,
  getCompletedAccountYears,
  getCommunityMilestoneBadges,
  getEarlyMemberBadge,
  getEarlySupporterBadge,
  getFoundingMemberBadge,
  getCommentMilestoneBadges,
  getPostMilestoneBadges,
  getProfileBadgeProgress,
  getProfileBadges,
  getProfileCardsPattern,
  getProfileCosmeticUnlockDescription,
  getProfileCosmeticUnlockHint,
  getProfileCosmeticUnlockNote,
  getProfileHeaderPattern,
  getProfileNameColorClassName,
  getProfilePanelPattern,
  getProfilePatternBackground,
  getProfilePatternLayer,
  getPromptMilestoneBadges,
  getVisibleProfileNameColorOptions,
  resolveProfileNameColor,
  getSiteCardsSurface,
  getSitePanelSurface,
  getSupportingBadges,
  getThemeStyle,
  getProfileCosmeticStatus,
  getVisibleProfileCosmeticOptions,
  isHealthyBadgeSystem,
  isDeveloperCosmeticsPreviewEnabled,
  isProfileColorUnlocked,
  type BadgeSlug,
  type NameColor,
  type ProfileColorOption,
  profileBackgroundPatternLabels,
  profileCustomizationSectionDetails,
  profileCardsColorBackgrounds,
  profileCardsColorOptions,
  profileHeaderBackgroundOptions,
  profileNameColorOptions,
  profileNameColorStyles,
  profilePanelColorBackgrounds,
  profilePanelColorOptions
} from "./personalization";

const noCosmeticEligibility = {
  earnedBadgeSlugs: [],
  accountAgeDays: 0
} as const;

const testMusic: ProfileMusicSelection = {
  trackId: "ng9rl",
  title: "lofi type beat",
  artist: "[bsdu]",
  url: "https://audius.co/bsdu/lofi-type-beat-14815",
  license: "CC BY"
};

describe("phase 2 personalization", () => {
  it("defines stable unique badge IDs across all requested categories", () => {
    const slugs = badgeCatalog.map((badge) => badge.slug);
    expect(badgeCatalog).toHaveLength(31);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(badgeCatalog.map((badge) => badge.category))).toEqual(
      new Set(["membership", "posting", "conversation", "community", "prompt", "founder", "subscription"])
    );
    expect(Object.keys(badgeEligibility).sort()).toEqual([...slugs].sort());
    expect(badgeCatalog.some((badge) => /verif/i.test(`${badge.slug} ${badge.label}`))).toBe(false);
  });

  it("names the posting badges by rank instead of numeric thresholds", () => {
    expect(getBadge("first-post")).toMatchObject({
      label: "First Post",
      description: "Shared an original post for the first time.",
      requirement: "Publish 1 original post"
    });
    expect(getBadge("posts-100")).toMatchObject({
      label: "Posting Regular",
      description: "A regular voice in original posts.",
      requirement: "Publish 100 original posts"
    });
    expect(getBadge("posts-1000")).toMatchObject({
      label: "Posting Veteran",
      description: "A veteran voice in original posts.",
      requirement: "Publish 1,000 original posts"
    });
    expect(getBadge("posts-10000")).toMatchObject({
      label: "Posting Legend",
      description: "A legendary voice in original posts.",
      requirement: "Publish 10,000 original posts"
    });
    expect(getBadge("posts-50000")).toMatchObject({
      label: "Posting Luminary",
      description: "A shining voice in original posts.",
      requirement: "Publish 50,000 original posts"
    });
  });

  it("gives every badge an exact unlock rule", () => {
    for (const badge of badgeCatalog) {
      expect(badge.requirement.length, badge.slug).toBeGreaterThan(3);
      expect(`${badge.description} ${badge.requirement}`, badge.slug).not.toMatch(/demo|placeholder/i);
    }

    const requirements = Object.fromEntries(
      badgeCatalog.map((badge) => [badge.slug, badge.requirement])
    );
    expect(requirements["early-member"]).toBe("Join before January 1, 2026");
    expect(requirements["one-year"]).toBe("Have an account for 1 full year");
    expect(requirements["first-post"]).toBe("Publish 1 original post");
    expect(requirements["active-conversationalist"]).toBe("Post 50 comments");
    expect(requirements["community-regular"]).toBe("Post in communities 25 times");
    expect(requirements["prompt-regular"]).toBe("Share 7 Daily Pictures");
    expect(requirements["founder"]).toBe("Chosen by Nativ as a founder");
    expect(requirements["founding-member"]).toBe("Join as one of the first 1,000 members");
    expect(requirements["early-supporter"]).toBe("Subscribe as one of the first 100 subscribers");
    expect(requirements["ad-free-supporter"]).toBe("Have an active ad-free subscription");
    expect(requirements["one-month-supporting"]).toBe("Keep a subscription for 30 days");
    expect(requirements["ten-years"]).toBe("Have an account for 10 full years");
    expect(requirements["posts-50000"]).toBe("Publish 50,000 original posts");
    expect(requirements["conversation-legend"]).toBe("Post 1,000 comments");
    expect(requirements["conversation-luminary"]).toBe("Post 10,000 comments");
    expect(requirements["community-pillar"]).toBe("Post in communities 500 times");
    expect(requirements["community-cornerstone"]).toBe("Post in communities 1,000 times");
    expect(requirements["prompt-legend"]).toBe("Share 100 Daily Pictures");
    expect(requirements["prompt-luminary"]).toBe("Share 365 Daily Pictures");
    expect(requirements["three-years-supporting"]).toBe("Keep a subscription for 1,095 days");
  });

  it("uses the configured early-member date cutoff, not ordinary account age", () => {
    expect(getEarlyMemberBadge("2025-12-31T23:59:59Z")?.slug).toBe("early-member");
    expect(getEarlyMemberBadge(EARLY_MEMBER_CUTOFF_DATE)).toBeNull();
    expect(getEarlyMemberBadge("not-a-date")).toBeNull();
  });

  it("awards account-age milestones only after their full anniversaries", () => {
    expect(getAccountAgeBadges("2025-01-01T00:00:00Z", new Date("2025-12-31T23:59:59Z"))).toEqual([]);
    expect(getAccountAgeBadges("2025-01-01T00:00:00Z", new Date("2026-01-01T00:00:00Z")).map((badge) => badge.slug))
      .toEqual(["one-year"]);
    expect(getAccountAgeBadges("2021-01-01T00:00:00Z", new Date("2026-01-01T00:00:00Z")).map((badge) => badge.slug))
      .toEqual(["one-year", "five-years"]);
    expect(getAccountAgeBadges("2016-01-01T00:00:00Z", new Date("2026-01-01T00:00:00Z")).map((badge) => badge.slug))
      .toEqual(["one-year", "five-years", "ten-years"]);
  });

  it("calculates non-negative full account-age days and handles invalid dates", () => {
    expect(getAccountAgeDays("2025-01-01T00:00:00Z", new Date("2025-01-02T23:59:59Z"))).toBe(1);
    expect(getAccountAgeDays("2025-01-03T00:00:00Z", new Date("2025-01-02T00:00:00Z"))).toBe(0);
    expect(getAccountAgeDays("not-a-date", new Date("2025-01-02T00:00:00Z"))).toBe(0);
  });

  it("counts only full account-age anniversaries", () => {
    expect(getCompletedAccountYears("2025-01-01T00:00:00Z", new Date("2025-12-31T23:59:59Z"))).toBe(0);
    expect(getCompletedAccountYears("2025-01-01T00:00:00Z", new Date("2026-01-01T00:00:00Z"))).toBe(1);
    expect(getCompletedAccountYears("2021-01-01T00:00:00Z", new Date("2026-06-01T00:00:00Z"))).toBe(5);
    expect(getCompletedAccountYears("not-a-date", new Date("2026-01-02T00:00:00Z"))).toBe(0);
  });

  it("awards cumulative post milestones from the supplied post count", () => {
    expect(getPostMilestoneBadges(0)).toEqual([]);
    expect(getPostMilestoneBadges(1.5)).toEqual([]);
    expect(getPostMilestoneBadges(99).map((badge) => badge.slug)).toEqual(["first-post"]);
    expect(getPostMilestoneBadges(100).map((badge) => badge.slug)).toEqual(["first-post", "posts-100"]);
    expect(getPostMilestoneBadges(10000).map((badge) => badge.slug)).toEqual([
      "first-post", "posts-100", "posts-1000", "posts-10000"
    ]);
    expect(getPostMilestoneBadges(50000).map((badge) => badge.slug)).toEqual([
      "first-post", "posts-100", "posts-1000", "posts-10000", "posts-50000"
    ]);
  });

  it("uses documented configurable demo thresholds for comment milestones", () => {
    expect(demoBadgeThresholds.activeConversationalistComments).toBe(50);
    expect(demoBadgeThresholds.conversationRegularComments).toBe(250);
    expect(getCommentMilestoneBadges(49).map((badge) => badge.slug)).toEqual(["first-conversation"]);
    expect(demoBadgeThresholds.conversationLegendComments).toBe(1000);
    expect(demoBadgeThresholds.conversationLuminaryComments).toBe(10000);
    expect(getCommentMilestoneBadges(250).map((badge) => badge.slug)).toEqual([
      "first-conversation", "active-conversationalist", "conversation-regular"
    ]);
    expect(getCommentMilestoneBadges(1000).map((badge) => badge.slug)).toEqual([
      "first-conversation", "active-conversationalist", "conversation-regular", "conversation-legend"
    ]);
    expect(getCommentMilestoneBadges(9999).some((badge) => badge.slug === "conversation-luminary")).toBe(false);
    expect(getCommentMilestoneBadges(10000).map((badge) => badge.slug)).toEqual([
      "first-conversation", "active-conversationalist", "conversation-regular", "conversation-legend", "conversation-luminary"
    ]);
  });

  it("awards community discussion, Daily Picture, and subscription milestones", () => {
    expect(getCommunityMilestoneBadges(0)).toEqual([]);
    expect(getCommunityMilestoneBadges(1).map((badge) => badge.slug)).toEqual(["community-member"]);
    expect(getCommunityMilestoneBadges(25).map((badge) => badge.slug)).toEqual([
      "community-member", "community-regular"
    ]);
    expect(getCommunityMilestoneBadges(100).map((badge) => badge.slug)).toEqual([
      "community-member", "community-regular", "community-contributor"
    ]);
    expect(getCommunityMilestoneBadges(500).map((badge) => badge.slug)).toEqual([
      "community-member", "community-regular", "community-contributor", "community-pillar"
    ]);
    expect(getCommunityMilestoneBadges(999).some((badge) => badge.slug === "community-cornerstone")).toBe(false);
    expect(getCommunityMilestoneBadges(1000).map((badge) => badge.slug)).toEqual([
      "community-member", "community-regular", "community-contributor", "community-pillar", "community-cornerstone"
    ]);
    expect(getPromptMilestoneBadges(0)).toEqual([]);
    expect(getPromptMilestoneBadges(1).map((badge) => badge.slug)).toEqual(["first-prompt"]);
    expect(getPromptMilestoneBadges(7).map((badge) => badge.slug)).toEqual([
      "first-prompt", "prompt-regular"
    ]);
    expect(getPromptMilestoneBadges(30).map((badge) => badge.slug)).toEqual([
      "first-prompt", "prompt-regular", "prompt-veteran"
    ]);
    expect(getPromptMilestoneBadges(100).map((badge) => badge.slug)).toEqual([
      "first-prompt", "prompt-regular", "prompt-veteran", "prompt-legend"
    ]);
    expect(getPromptMilestoneBadges(364).some((badge) => badge.slug === "prompt-luminary")).toBe(false);
    expect(getPromptMilestoneBadges(365).map((badge) => badge.slug)).toEqual([
      "first-prompt", "prompt-regular", "prompt-veteran", "prompt-legend", "prompt-luminary"
    ]);
    expect(getSupportingBadges({ activeSubscription: false, subscriptionDays: 0 })).toEqual([]);
    expect(getSupportingBadges({ activeSubscription: true, subscriptionDays: 7 }).map((badge) => badge.slug))
      .toEqual(["ad-free-supporter"]);
    expect(getSupportingBadges({ activeSubscription: false, subscriptionDays: 30 }).map((badge) => badge.slug))
      .toEqual(["one-month-supporting"]);
    expect(getSupportingBadges({ activeSubscription: true, subscriptionDays: 365 }).map((badge) => badge.slug))
      .toEqual(["ad-free-supporter", "one-month-supporting", "one-year-supporting"]);
    expect(getSupportingBadges({ activeSubscription: false, subscriptionDays: 1095 }).map((badge) => badge.slug))
      .toEqual(["one-month-supporting", "one-year-supporting", "three-years-supporting"]);
  });

  it("keeps founder designation separate from member and subscriber rank rules", () => {
    expect(badgeEligibility.founder.basis).toBe("manual-assignment");
    expect(getFoundingMemberBadge(1000)?.slug).toBe("founding-member");
    expect(getFoundingMemberBadge(1001)).toBeNull();
    expect(getFoundingMemberBadge(0)).toBeNull();
    expect(getEarlySupporterBadge(100)?.slug).toBe("early-supporter");
    expect(getEarlySupporterBadge(101)).toBeNull();
  });

  it("combines supported age/post rules with explicit demo assignments", () => {
    expect(getProfileBadges({
      createdAt: "2025-01-01T00:00:00Z",
      postCount: 1,
      assignedBadgeSlugs: ["founder", "first-prompt"],
      now: new Date("2026-02-01T00:00:00Z")
    }).map((badge) => badge.slug)).toEqual([
      "early-member", "one-year", "first-post", "first-prompt", "founder"
    ]);
  });

  it("creates a profile customization package with user values", () => {
    const profile = buildProfileCustomization({
      nameColor: "gold",
      profilePanelColor: "midnight",
      profileCardsColor: "plum",
      theme: "aurora",
      background: "forest",
      backgroundPattern: true,
      profilePanelPattern: true,
      profileCardsPattern: true,
      music: testMusic
    });

    expect(profile.nameColor).toBe("gold");
    expect(profile.profilePanelColor).toBe("midnight");
    expect(profile.profileCardsColor).toBe("plum");
    expect(profile.theme).toBe("aurora");
    expect(profile.background).toBe("forest");
    expect(profile.backgroundPattern).toBe(true);
    expect(profile.profilePanelPattern).toBe(true);
    expect(profile.profileCardsPattern).toBe(true);
    expect(profile.music).toEqual(testMusic);
    expect(buildProfileCustomization()).toMatchObject({
      music: null,
      backgroundPattern: false,
      profilePanelPattern: false,
      profileCardsPattern: false
    });
  });

  it("gives each rare legendary background color its own optional pattern", () => {
    const headerPatterns = Object.fromEntries(
      profileHeaderBackgroundOptions.filter((option) => option.pattern).map((option) => [option.value, option.pattern])
    );
    const panelPatterns = Object.fromEntries(
      profilePanelColorOptions.filter((option) => option.pattern).map((option) => [option.value, option.pattern])
    );
    const cardsPatterns = Object.fromEntries(
      profileCardsColorOptions.filter((option) => option.pattern).map((option) => [option.value, option.pattern])
    );

    expect(headerPatterns).toEqual({
      "solar-flare": "solar",
      "deep-cosmos": "cosmos",
      "velvet-dusk": "velvet",
      "emerald-crown": "emerald",
      "prism-sky": "prism",
      "sovereign-amethyst": "amethyst"
    });
    expect(panelPatterns).toEqual({ solar: "solar", velvet: "velvet", emerald: "emerald" });
    expect(cardsPatterns).toEqual({ cosmic: "cosmos", prism: "prism", sovereign: "amethyst" });
    expect(getProfileHeaderPattern("deep-cosmos")).toBe("cosmos");
    expect(getProfileHeaderPattern("forest")).toBeUndefined();
    expect(getProfilePanelPattern("solar")).toBe("solar");
    expect(getProfilePanelPattern("midnight")).toBeUndefined();
    expect(getProfileCardsPattern("cosmic")).toBe("cosmos");
    expect(getProfileCardsPattern("plum")).toBeUndefined();
    expect(profileBackgroundPatternLabels).toEqual({
      solar: "Solar rays",
      cosmos: "Stars and space",
      velvet: "Velvet folds",
      emerald: "Emerald facets",
      prism: "Prism beams",
      amethyst: "Amethyst crystals"
    });
    expect(getProfilePatternLayer("cosmos")).toBe("var(--profile-pattern-cosmos)");
    expect(getProfilePatternLayer(undefined)).toBe("none");
    expect(getProfilePatternBackground("var(--profile-panel-cosmic)", "cosmos"))
      .toBe("var(--profile-pattern-cosmos), var(--profile-panel-cosmic)");
    expect(getProfilePatternBackground("var(--profile-panel-cosmic)", undefined))
      .toBe("var(--profile-panel-cosmic)");
  });

  it("uses the original white Nativ name color as the default option", () => {
    expect(buildProfileCustomization().nameColor).toBe("nativ");
    expect(buildProfileCustomization().background).toBe("forest");
    expect(profileNameColorOptions.find((option) => option.value === "nativ")).toMatchObject({
      label: "Nativ",
      treatment: "default"
    });
    expect(profileHeaderBackgroundOptions.find((option) => option.value === "founder")?.unlock).toEqual({
      method: "earned-badge",
      badgeSlug: "founder"
    });
  });

  it("exposes six named gradient header colors and six tint/solid panel families", () => {
    const expectedGradientNames = {
      red: "Crimson Current (Red Gradient)",
      orange: "Citrus Ember (Orange Gradient)",
      yellow: "Golden Hour (Yellow Gradient)",
      green: "Verdant Tide (Green Gradient)",
      blue: "Azure Drift (Blue Gradient)",
      purple: "Amethyst Haze (Purple Gradient)"
    } as const;
    for (const family of basicColorFamilies) {
      expect(profileHeaderBackgroundOptions.some((option) => option.value === `solid-${family}`)).toBe(false);
      expect(profileHeaderBackgroundOptions.find((option) => option.value === `gradient-${family}`)).toMatchObject({
        label: expectedGradientNames[family],
        treatment: "gradient"
      });
      expect(profilePanelColorOptions.some((option) => option.value === `${family}-tint` && option.treatment === "tint")).toBe(true);
      expect(profilePanelColorOptions.some((option) => option.value === `${family}-solid` && option.treatment === "solid")).toBe(true);
      expect(profileCardsColorOptions.some((option) => option.value === `${family}-tint` && option.treatment === "tint")).toBe(true);
      expect(profileCardsColorOptions.some((option) => option.value === `${family}-solid` && option.treatment === "solid")).toBe(true);
    }
    expect(profileHeaderBackgroundOptions.every((option) => option.treatment !== "solid")).toBe(true);
    const allHeaderOptions = getVisibleProfileCosmeticOptions(
      profileHeaderBackgroundOptions,
      { ...noCosmeticEligibility, allCosmeticsUnlocked: true }
    );
    for (const family of basicColorFamilies) {
      expect(allHeaderOptions.some((option) => option.value === `gradient-${family}`)).toBe(true);
    }
    expect(profilePanelColorOptions.find((option) => option.value === "red-tint")?.label).toBe("Crimson Mist (Red Tint)");
    expect(profilePanelColorOptions.find((option) => option.value === "red-solid")?.label).toBe("Crimson Velvet (Red Solid)");
    expect(profileCardsColorOptions.find((option) => option.value === "blue-tint")?.label).toBe("Azure Mist (Blue Tint)");
    expect(profileCardsColorOptions.find((option) => option.value === "blue-solid")?.label).toBe("Azure Slate (Blue Solid)");
  });

  it("hides locked name colors until eligibility unlocks them, and shows all for the founder debug account", () => {
    const expectedValues = [
      "nativ", "gold", "sage", "silver", "decade-silver",
      "coral", "solar-coral", "violet", "luminary-violet",
      "jade", "cornerstone-jade", "azure", "luminary-azure"
    ];
    expect(profileNameColorOptions.map((option) => option.value)).toEqual(expectedValues);
    expect(getVisibleProfileCosmeticOptions(profileNameColorOptions, noCosmeticEligibility).map((option) => option.value))
      .toEqual(["nativ"]);
    expect(getVisibleProfileCosmeticOptions(
      profileNameColorOptions,
      { ...noCosmeticEligibility, allCosmeticsUnlocked: true }
    ).map((option) => option.value)).toEqual(expectedValues);

    const badgeUnlocks: Record<string, BadgeSlug> = {
      gold: "founder",
      silver: "five-years",
      "decade-silver": "ten-years",
      coral: "posts-10000",
      "solar-coral": "posts-50000",
      violet: "conversation-legend",
      "luminary-violet": "conversation-luminary",
      jade: "community-pillar",
      "cornerstone-jade": "community-cornerstone",
      azure: "prompt-legend",
      "luminary-azure": "prompt-luminary"
    };
    for (const [value, badgeSlug] of Object.entries(badgeUnlocks)) {
      const option = profileNameColorOptions.find((entry) => entry.value === value)!;
      expect(getProfileCosmeticStatus(option, noCosmeticEligibility), value).toBe("locked");
      expect(getProfileCosmeticStatus(option, { earnedBadgeSlugs: [badgeSlug], accountAgeDays: 0 }), value).toBe("available");
    }

    const sageOption = profileNameColorOptions.find((option) => option.value === "sage")!;
    expect(getProfileCosmeticStatus(sageOption, { earnedBadgeSlugs: [], accountAgeDays: 364 })).toBe("locked");
    expect(getProfileCosmeticStatus(sageOption, { earnedBadgeSlugs: [], accountAgeDays: 365 })).toBe("available");
    // A leap-day account can reach 365 days before its first full anniversary.
    expect(getProfileCosmeticStatus(sageOption, { earnedBadgeSlugs: [], accountAgeDays: 365, accountAgeYears: 0 })).toBe("locked");
    expect(getProfileCosmeticStatus(sageOption, { earnedBadgeSlugs: [], accountAgeDays: 365, accountAgeYears: 1 })).toBe("available");
  });

  it("defaults profile colors and gates earned colors behind their matching badges", () => {
    const profile = buildProfileCustomization();
    expect(profile.profilePanelColor).toBe("default");
    expect(profile.profileCardsColor).toBe("default");
    expect(profileNameColorOptions.find((option) => option.value === "gold")?.unlock).toEqual({ method: "earned-badge", badgeSlug: "founder" });
    expect(profilePanelColorOptions.find((option) => option.value === "midnight")?.unlock).toEqual({ method: "earned-badge", badgeSlug: "founding-member" });
    expect(profileCardsColorOptions.find((option) => option.value === "plum")?.unlock).toEqual({ method: "earned-badge", badgeSlug: "early-supporter" });

    const goldOption = profileNameColorOptions.find((option) => option.value === "gold");
    expect(goldOption && isProfileColorUnlocked(goldOption, noCosmeticEligibility)).toBe(false);
    expect(goldOption && isProfileColorUnlocked(goldOption, { earnedBadgeSlugs: ["founder"], accountAgeDays: 0 })).toBe(true);
    expect(isProfileColorUnlocked(profilePanelColorOptions[1], noCosmeticEligibility)).toBe(true);
    expect(isProfileColorUnlocked(profilePanelColorOptions.find((option) => option.value === "midnight")!, { earnedBadgeSlugs: ["founding-member"], accountAgeDays: 0 })).toBe(true);
    expect(isProfileColorUnlocked(profileCardsColorOptions.find((option) => option.value === "plum")!, { earnedBadgeSlugs: ["early-supporter"], accountAgeDays: 0 })).toBe(true);
  });

  it("starts everyone with a small set of distinct free colors", () => {
    expect(profileNameColorOptions.filter((option) => !option.unlock).map((option) => option.value)).toEqual(["nativ"]);
    expect(profileHeaderBackgroundOptions.filter((option) => !option.unlock).map((option) => option.value))
      .toEqual(["forest", "sunset", "lavender"]);
    expect(profilePanelColorOptions.filter((option) => !option.unlock).map((option) => option.value))
      .toEqual(["default", "blue-tint"]);
    expect(profileCardsColorOptions.filter((option) => !option.unlock).map((option) => option.value))
      .toEqual(["default", "blue-tint"]);
    expect(profileHeaderBackgroundOptions.filter((option) => !option.unlock)).toHaveLength(3);
    expect(profilePanelColorOptions.filter((option) => !option.unlock)).toHaveLength(2);
    expect(profileCardsColorOptions.filter((option) => !option.unlock)).toHaveLength(2);
  });

  it("maps every locked color to an exact badge, event, or thank-you rule", () => {
    const expectedHeaderBadges: Record<string, string> = {
      aurora: "one-year",
      "gradient-red": "conversation-regular",
      "gradient-orange": "posts-1000",
      "gradient-yellow": "five-years",
      "gradient-green": "community-contributor",
      "gradient-blue": "prompt-regular",
      "gradient-purple": "one-year-supporting",
      founder: "founder",
      "solar-flare": "posts-50000",
      "deep-cosmos": "ten-years",
      "velvet-dusk": "conversation-legend",
      "emerald-crown": "community-pillar",
      "prism-sky": "prompt-legend",
      "sovereign-amethyst": "three-years-supporting"
    };
    const headerBadges: Record<string, string> = {};
    for (const option of profileHeaderBackgroundOptions) {
      if (option.unlock?.method === "earned-badge") {
        headerBadges[option.value] = option.unlock.badgeSlug;
      }
    }
    expect(headerBadges).toEqual(expectedHeaderBadges);

    const expectedNameBadges: Record<string, string> = {
      gold: "founder",
      silver: "five-years",
      "decade-silver": "ten-years",
      coral: "posts-10000",
      "solar-coral": "posts-50000",
      violet: "conversation-legend",
      "luminary-violet": "conversation-luminary",
      jade: "community-pillar",
      "cornerstone-jade": "community-cornerstone",
      azure: "prompt-legend",
      "luminary-azure": "prompt-luminary"
    };
    const nameBadges: Record<string, string> = {};
    for (const option of profileNameColorOptions) {
      if (option.unlock?.method === "earned-badge") {
        nameBadges[option.value] = option.unlock.badgeSlug;
      }
    }
    expect(nameBadges).toEqual(expectedNameBadges);

    const expectedFamilyBadges: Record<string, string> = {
      "red-tint": "first-conversation",
      "red-solid": "active-conversationalist",
      "orange-tint": "first-post",
      "orange-solid": "posts-100",
      "yellow-tint": "one-year",
      "yellow-solid": "five-years",
      "green-tint": "community-member",
      "green-solid": "community-regular",
      "blue-solid": "first-prompt",
      "purple-tint": "ad-free-supporter",
      "purple-solid": "one-month-supporting"
    };
    for (const options of [profilePanelColorOptions, profileCardsColorOptions]) {
      const familyBadges: Record<string, string> = {};
      for (const option of options) {
        if (option.value in expectedFamilyBadges && option.unlock?.method === "earned-badge") {
          familyBadges[option.value] = option.unlock.badgeSlug;
        }
      }
      expect(familyBadges).toEqual(expectedFamilyBadges);
    }
  });

  it("defines every name color variable and shine rule for dark and light themes", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    const nameColorVariables = [
      "gold", "gold-shine", "gold-deep", "sage", "silver", "silver-shine", "silver-deep",
      "coral", "coral-shine", "coral-deep",
      "violet", "violet-shine", "violet-deep",
      "jade", "jade-shine", "jade-deep",
      "azure", "azure-shine", "azure-deep"
    ];
    for (const name of nameColorVariables) {
      const property = `--profile-name-${name}:`;
      const definitions = css.split("\n").filter((line) => line.trim().startsWith(property));
      expect(definitions, property).toHaveLength(2);
    }
    expect(css).not.toContain("--profile-name-bronze:");
    expect(css).not.toContain("@keyframes profile-name-shine");
    expect(css).toContain("@keyframes profile-name-glow-shine");
    const shineRule = css.match(/\.profile-name-shine \{([^}]*)\}/)?.[1] ?? "";
    expect(shineRule).toContain("color: var(--profile-name-shine-base);");
    expect(shineRule).toContain("text-shadow:");
    expect(shineRule).toContain("color-mix(in srgb, var(--profile-name-shine-base) 45%, transparent)");
    expect(shineRule).toContain("color-mix(in srgb, var(--profile-name-shine-deep) 45%, transparent)");
    expect(shineRule).not.toMatch(/linear-gradient|background-clip|background-image|text-fill-color|text-stroke|filter:|\bborder(?:-radius|-color)?:|\bbox-shadow:|box-decoration-break/);
    expect(shineRule).toContain("animation: profile-name-glow-shine 2.6s cubic-bezier(0.37, 0, 0.63, 1) infinite;");
    const glowKeyframes = css.match(/@keyframes profile-name-glow-shine \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(glowKeyframes).toContain("0%, 100% {");
    expect(glowKeyframes).toContain("50% {");
    expect(glowKeyframes).toContain("0 0 0.18em color-mix(in srgb, var(--profile-name-shine-base) 45%, transparent)");
    expect(glowKeyframes).toContain("0 0 0.42em color-mix(in srgb, var(--profile-name-shine-deep) 45%, transparent)");
    expect(glowKeyframes).toContain("0 0 0.22em color-mix(in srgb, var(--profile-name-shine-highlight) 70%, transparent)");
    expect(glowKeyframes).toContain("0 0 0.55em color-mix(in srgb, var(--profile-name-shine-highlight) 55%, transparent)");
    expect(glowKeyframes.match(/(?:^|\n)\s*\d+(?:\.\d+)?%(?:,\s*\d+(?:\.\d+)?%)?\s*\{/g)?.map((match) => match.trim())).toEqual(["0%, 100% {", "50% {"]);
    expect(glowKeyframes).not.toMatch(/filter|text-stroke/);
    expect([...new Set(glowKeyframes.match(/(?:^|\n)\s*(?:[a-z-]+):/g)?.map((match) => match.trim()))]).toEqual(["text-shadow:"]);
    const reducedMotionRule = css.match(/@media \(prefers-reduced-motion: reduce\) \{\n  \.profile-name-shine \{([^}]*)\}/)?.[1] ?? "";
    expect(reducedMotionRule).toContain("animation: none;");
    expect(reducedMotionRule).toContain("text-shadow:");
    expect(reducedMotionRule).toContain("color-mix(in srgb, var(--profile-name-shine-highlight) 60%, transparent)");
    expect(reducedMotionRule).toContain("color-mix(in srgb, var(--profile-name-shine-highlight) 45%, transparent)");
    expect(reducedMotionRule).not.toMatch(/filter|text-stroke/);
    for (const value of ["gold", "decade-silver", "solar-coral", "luminary-violet", "cornerstone-jade", "luminary-azure"] as const) {
      expect(css).toContain(`.profile-name-shine--${value}`);
      expect(getProfileNameColorClassName(value)).toContain(`profile-name-shine--${value}`);
    }
    expect(getProfileNameColorClassName("gold")).toBe("profile-name-shine profile-name-shine--gold");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  \.profile-name-shine \{/);
  });

  it("defines a theme-aware CSS pattern layer for every rare background pattern", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    for (const pattern of ["solar", "cosmos", "velvet", "emerald", "prism", "amethyst"] as const) {
      expect(css, pattern).toContain(`--profile-pattern-${pattern}:`);
    }
    expect(css.match(/--profile-pattern-cosmos:/g)).toHaveLength(1);
    for (const tone of [
      "ink", "soft-ink", "faint-ink", "sun", "rose", "mint", "sky", "violet",
      "prism-red", "prism-gold", "prism-green", "prism-blue", "prism-violet"
    ]) {
      const property = `--profile-pattern-${tone}:`;
      const definitions = css.split("\n").filter((line) => line.trim().startsWith(property));
      expect(definitions, property).toHaveLength(2);
    }
    expect(css).toContain("var(--profile-pattern-sun) 4.5px");
    expect(css).toContain(".customization-pattern-toggle");
  });

  it("styles badge stars as fill-only shapes and shine lines with a gold glow", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    expect(css).not.toContain(".badge-icon-number");
    expect(css).toMatch(/\.badge-icon-star \{\n  stroke: none;\n\}/);
    expect(css).toMatch(/\.badge-icon-shine \{\n  filter: drop-shadow\(/);
  });

  it("keeps light-theme shine highlights at AA contrast on light cards", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    const luminance = (hex: string) =>
      [1, 3, 5]
        .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
        .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const contrast = (foreground: string, background: string) => {
      const a = luminance(foreground);
      const b = luminance(background);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    for (const family of ["gold", "silver", "coral", "violet", "jade", "azure"]) {
      const definitions = [...css.matchAll(new RegExp(`--profile-name-${family}-shine: (#[0-9a-f]{6});`, "g"))];
      expect(definitions, family).toHaveLength(2);
      const lightHighlight = definitions[definitions.length - 1][1];
      expect(contrast(lightHighlight, "#f1ece3"), family).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives each high-rank badge a solid name color and its top badge a matching shine color", () => {
    const highRankPairs: Array<{
      baseValue: NameColor;
      topValue: NameColor;
      baseLabel: string;
      topLabel: string;
      baseBadge: BadgeSlug;
      topBadge: BadgeSlug;
    }> = [
      { baseValue: "silver", topValue: "decade-silver", baseLabel: "Five-Year Silver", topLabel: "Decade Silver", baseBadge: "five-years", topBadge: "ten-years" },
      { baseValue: "coral", topValue: "solar-coral", baseLabel: "Ten-K Coral", topLabel: "Solar Coral", baseBadge: "posts-10000", topBadge: "posts-50000" },
      { baseValue: "violet", topValue: "luminary-violet", baseLabel: "Legend Violet", topLabel: "Luminary Violet", baseBadge: "conversation-legend", topBadge: "conversation-luminary" },
      { baseValue: "jade", topValue: "cornerstone-jade", baseLabel: "Pillar Jade", topLabel: "Cornerstone Jade", baseBadge: "community-pillar", topBadge: "community-cornerstone" },
      { baseValue: "azure", topValue: "luminary-azure", baseLabel: "Legend Azure", topLabel: "Luminary Azure", baseBadge: "prompt-legend", topBadge: "prompt-luminary" }
    ];

    for (const pair of highRankPairs) {
      const base = profileNameColorOptions.find((option) => option.value === pair.baseValue)!;
      const top = profileNameColorOptions.find((option) => option.value === pair.topValue)!;
      expect(base, pair.baseValue).toMatchObject({
        label: pair.baseLabel,
        unlock: { method: "earned-badge", badgeSlug: pair.baseBadge }
      });
      expect(base.effect, pair.baseValue).toBeUndefined();
      expect(base.replaces, pair.baseValue).toBeUndefined();
      expect(top, pair.topValue).toMatchObject({
        label: pair.topLabel,
        effect: "shine",
        replaces: pair.baseValue,
        unlock: { method: "earned-badge", badgeSlug: pair.topBadge }
      });
      expect(profileNameColorStyles[base.value], pair.baseValue).toBe(profileNameColorStyles[top.value]);
      expect(getProfileNameColorClassName(base.value), pair.baseValue).toBe("");
      expect(getProfileNameColorClassName(top.value), pair.topValue)
        .toBe(`profile-name-shine profile-name-shine--${pair.topValue}`);
      expect(top.swatch, pair.topValue).toBe(profileNameColorStyles[top.value]);
      expect(top.swatch, pair.topValue).not.toContain("linear-gradient");
    }

    const founderGold = profileNameColorOptions.find((option) => option.value === "gold")!;
    expect(founderGold).toMatchObject({
      label: "Founder Gold",
      effect: "shine",
      unlock: { method: "earned-badge", badgeSlug: "founder" }
    });
    expect(founderGold.replaces).toBeUndefined();
    expect(founderGold.swatch).toBe(profileNameColorStyles.gold);
    expect(getProfileNameColorClassName("gold")).toBe("profile-name-shine profile-name-shine--gold");
  });

  it("replaces solid high-rank name colors with their shine upgrade once earned", () => {
    const baseValues = ["silver", "coral", "violet", "jade", "azure"] as const;
    const topValues = ["decade-silver", "solar-coral", "luminary-violet", "cornerstone-jade", "luminary-azure"] as const;
    const baseBadges: BadgeSlug[] = ["five-years", "posts-10000", "conversation-legend", "community-pillar", "prompt-legend"];
    const topBadges: BadgeSlug[] = ["ten-years", "posts-50000", "conversation-luminary", "community-cornerstone", "prompt-luminary"];

    // Before any color is earned, only the free Nativ color shows.
    const lockedValues = getVisibleProfileNameColorOptions(noCosmeticEligibility).map((option) => option.value);
    expect(lockedValues).toEqual(["nativ"]);
    const baseOnlyValues = getVisibleProfileNameColorOptions({
      earnedBadgeSlugs: baseBadges,
      accountAgeDays: 0
    }).map((option) => option.value);
    expect(baseOnlyValues).toEqual(["nativ", ...baseValues]);

    // Earning each top badge swaps its solid color for the shining upgrade.
    const upgradedValues = getVisibleProfileNameColorOptions({
      earnedBadgeSlugs: [...baseBadges, ...topBadges],
      accountAgeDays: 0
    }).map((option) => option.value);
    expect(upgradedValues).toEqual(["nativ", ...topValues]);

    // Top badges also replace the color when they are the only badge earned.
    for (const [index, baseValue] of baseValues.entries()) {
      const topValue = topValues[index];
      const topBadge = topBadges[index];
      const eligibility = { earnedBadgeSlugs: [topBadge], accountAgeDays: 0 } as const;
      expect(getVisibleProfileNameColorOptions(eligibility).map((option) => option.value), topBadge)
        .not.toContain(baseValue);
      expect(getVisibleProfileNameColorOptions(eligibility).map((option) => option.value), topBadge)
        .toContain(topValue);
      expect(resolveProfileNameColor(baseValue, noCosmeticEligibility)).toBe(baseValue);
      expect(resolveProfileNameColor(baseValue, { earnedBadgeSlugs: baseBadges, accountAgeDays: 0 })).toBe(baseValue);
      expect(resolveProfileNameColor(baseValue, eligibility)).toBe(topValue);
      expect(resolveProfileNameColor(topValue, eligibility)).toBe(topValue);
    }
    expect(resolveProfileNameColor("nativ", { earnedBadgeSlugs: topBadges, accountAgeDays: 0 })).toBe("nativ");

    // The developer catalog can preview locked upgrades, but earned ones still replace the base color.
    expect(getVisibleProfileNameColorOptions(noCosmeticEligibility, true).map((option) => option.value))
      .toEqual([
        "nativ", "gold", "sage", "silver", "decade-silver",
        "coral", "solar-coral", "violet", "luminary-violet",
        "jade", "cornerstone-jade", "azure", "luminary-azure"
      ]);
    expect(getVisibleProfileNameColorOptions({ earnedBadgeSlugs: topBadges, accountAgeDays: 0 }, true).map((option) => option.value))
      .toEqual(["nativ", "gold", "sage", ...topValues]);

    // The founder debug account sees and can use every released name color.
    const founderEligibility = { ...noCosmeticEligibility, allCosmeticsUnlocked: true };
    expect(getVisibleProfileNameColorOptions(founderEligibility).map((option) => option.value))
      .toEqual([
        "nativ", "gold", "sage", "silver", "decade-silver",
        "coral", "solar-coral", "violet", "luminary-violet",
        "jade", "cornerstone-jade", "azure", "luminary-azure"
      ]);
    expect(resolveProfileNameColor("silver", founderEligibility)).toBe("silver");
    expect(resolveProfileNameColor("decade-silver", founderEligibility)).toBe("decade-silver");
  });

  it("lists each badge's tied color rewards and leaves Early Member without one", () => {
    expect(getBadgeRewardLabels("founder")).toEqual([
      "Founder Gold name (shine)",
      "Founder Gold header"
    ]);
    expect(getBadgeRewardLabels("ten-years")).toEqual([
      "Decade Silver name (shine)",
      "Deep Cosmos header",
      "Cosmic Glass cards and divs"
    ]);
    expect(getBadgeRewardLabels("posts-50000")).toEqual([
      "Solar Coral name (shine)",
      "Solar Flare header",
      "Solar Forge main panels"
    ]);
    expect(getBadgeRewardLabels("conversation-luminary")).toEqual(["Luminary Violet name (shine)"]);
    expect(getBadgeRewardLabels("community-cornerstone")).toEqual(["Cornerstone Jade name (shine)"]);
    expect(getBadgeRewardLabels("prompt-luminary")).toEqual(["Luminary Azure name (shine)"]);
    expect(getBadgeRewardLabels("five-years")).toEqual([
      "Five-Year Silver name",
      "Golden Hour header",
      "Golden Ochre main panels",
      "Golden Ochre cards and divs"
    ]);
    expect(getBadgeRewardLabels("prompt-veteran")).toEqual([]);
    expect(getBadgeRewardLabels("early-member")).toEqual([]);
  });

  it("offers rare legendary colors for the largest milestones", () => {
    expect(profilePanelColorOptions.find((option) => option.value === "solar")).toMatchObject({
      label: "Solar Forge",
      unlock: { method: "earned-badge", badgeSlug: "posts-50000" }
    });
    expect(profilePanelColorOptions.find((option) => option.value === "velvet")).toMatchObject({
      label: "Velvet Throne",
      unlock: { method: "earned-badge", badgeSlug: "conversation-legend" }
    });
    expect(profilePanelColorOptions.find((option) => option.value === "emerald")).toMatchObject({
      label: "Emerald Keep",
      unlock: { method: "earned-badge", badgeSlug: "community-pillar" }
    });
    expect(profileCardsColorOptions.find((option) => option.value === "cosmic")).toMatchObject({
      label: "Cosmic Glass",
      unlock: { method: "earned-badge", badgeSlug: "ten-years" }
    });
    expect(profileCardsColorOptions.find((option) => option.value === "prism")).toMatchObject({
      label: "Prism Glass",
      unlock: { method: "earned-badge", badgeSlug: "prompt-legend" }
    });
    expect(profileCardsColorOptions.find((option) => option.value === "sovereign")).toMatchObject({
      label: "Sovereign Plum",
      unlock: { method: "earned-badge", badgeSlug: "three-years-supporting" }
    });

    const legendaryHeaderExpectations: Record<string, string> = {
      "solar-flare": "posts-50000",
      "deep-cosmos": "ten-years",
      "velvet-dusk": "conversation-legend",
      "emerald-crown": "community-pillar",
      "prism-sky": "prompt-legend",
      "sovereign-amethyst": "three-years-supporting"
    };
    for (const [value, badgeSlug] of Object.entries(legendaryHeaderExpectations)) {
      const option = profileHeaderBackgroundOptions.find((item) => item.value === value)!;
      expect(option.treatment, value).toBe("gradient");
      expect(option.unlock, value).toEqual({ method: "earned-badge", badgeSlug });
      expect(getProfileCosmeticStatus(option, noCosmeticEligibility), value).toBe("locked");
    }

    const solarHeader = profileHeaderBackgroundOptions.find((option) => option.value === "solar-flare")!;
    expect(getProfileCosmeticUnlockHint(solarHeader, noCosmeticEligibility))
      .toBe("Locked · Requires the Posting Luminary badge · Publish 50,000 original posts");
    expect(getProfileCosmeticUnlockHint(solarHeader, { earnedBadgeSlugs: ["posts-50000"], accountAgeDays: 0 }))
      .toBe("Unlocked by the Posting Luminary badge · Publish 50,000 original posts");
    const sovereignHeader = profileHeaderBackgroundOptions.find((option) => option.value === "sovereign-amethyst")!;
    expect(getProfileCosmeticUnlockHint(sovereignHeader, noCosmeticEligibility))
      .toBe("Locked · Requires the Three Years Supporting badge · Keep a subscription for 1,095 days. Subscription time is not tracked across plans yet.");
  });

  it("keeps name color rewards on the high-rank badges", () => {
    const nameColorBadges = new Set<string>();
    for (const option of profileNameColorOptions) {
      if (option.unlock?.method === "earned-badge") {
        nameColorBadges.add(option.unlock.badgeSlug);
      }
    }

    expect([...nameColorBadges].sort()).toEqual([
      "community-cornerstone",
      "community-pillar",
      "conversation-legend",
      "conversation-luminary",
      "five-years",
      "founder",
      "posts-10000",
      "posts-50000",
      "prompt-legend",
      "prompt-luminary",
      "ten-years"
    ]);
  });

  it("maps chosen panel and card colors to site-wide surfaces", () => {
    expect(getSitePanelSurface("default")).toBeNull();
    expect(getSitePanelSurface("red-tint")).toBe("var(--profile-panel-red-tint)");
    expect(getSitePanelSurface("midnight")).toBe("var(--profile-panel-midnight)");
    expect(getSitePanelSurface("solar")).toBe("var(--profile-panel-solar)");
    expect(getSiteCardsSurface("default")).toBeNull();
    expect(getSiteCardsSurface("plum")).toBe("var(--profile-panel-plum)");
    expect(getSiteCardsSurface("cosmic")).toBe("var(--profile-panel-cosmic)");
    for (const option of profilePanelColorOptions) {
      expect(profilePanelColorBackgrounds[option.value], option.value).toBeTruthy();
    }
    for (const option of profileCardsColorOptions) {
      expect(profileCardsColorBackgrounds[option.value], option.value).toBeTruthy();
    }
  });

  it("wires every header color and site chrome into the theme CSS", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    for (const option of getVisibleProfileCosmeticOptions(
      profileHeaderBackgroundOptions,
      { ...noCosmeticEligibility, allCosmeticsUnlocked: true }
    )) {
      if (option.value !== "gradient-event-preview") {
        expect(css, `${option.value} banner`).toContain(`.profile-banner[data-profile-header-theme="${option.value}"]`);
      }
      expect(css, `${option.value} dark comment tint`).toContain(`.comment-item[data-comment-theme="${option.value}"]`);
      expect(css, `${option.value} light comment tint`).toContain(`[data-theme="light"] .comment-item[data-comment-theme="${option.value}"]`);
    }
    expect(css).toContain("--surface-primary-pattern: none;");
    expect(css).toContain("--surface-secondary-pattern: none;");
    expect(css).toContain("--surface-primary-bg: var(--surface-primary-pattern), var(--surface-primary);");
    expect(css).toContain("--surface-secondary-bg: var(--surface-secondary-pattern), var(--surface-secondary);");
    expect(css).toContain("--surface-primary-bg: var(--surface-primary);");
    expect(css).toContain("--surface-secondary-bg: var(--surface-secondary);");
    expect(css).toContain("box-shadow: 0 0 0 2px var(--surface-primary);");
    expect(css).toContain("border: 2px solid var(--panel);");
    expect(css).toContain(".topbar {\n  background: var(--surface-primary-bg);\n}");
    expect(css).toContain("[data-theme=\"light\"] .topbar {\n  background: var(--surface-primary-bg);\n}");
    expect(css).toContain("background: var(--surface-primary-bg);\n  box-shadow:\n    0 14px 34px");
    expect(css).toContain("[data-theme=\"light\"] .profile-banner .light-text");
    expect(css).toContain(".panel,\n.empty-state {\n  background: var(--surface-primary-bg);\n}");
    expect(css).toContain(".post-card,\n.rail .panel,\n.daily-picture-teaser,\n.discovery-item,");
    expect(css).toContain(".community-overview-aside,");
    expect(css).toContain("[data-theme=\"light\"] .post-card,\n[data-theme=\"light\"] .rail .panel,\n[data-theme=\"light\"] .daily-picture-teaser,\n[data-theme=\"light\"] .community-overview-aside {\n  background: var(--surface-secondary-bg);");
    expect(css).toMatch(/\.banner-ad \{[^}]*background: var\(--surface-primary-bg\);/);
    expect(css).toMatch(/\.banner-ad-slot \{[^}]*background: var\(--surface-primary-bg\);/);
    expect(css).toMatch(/\[data-theme="light"\] \.banner-ad \{[^}]*background: var\(--surface-primary-bg\);/);
    expect(css).toMatch(/\[data-theme="light"\] \.banner-ad-slot \{[^}]*background: var\(--surface-primary-bg\);/);
    expect(css).toMatch(/\.composer-tag-field \{[^}]*background: var\(--surface-primary\);/);
    expect(css).toMatch(/\.mail-recipient-box \{[^}]*background: var\(--surface-primary\);/);
    expect(css).toMatch(/\.profile-customization-dialog-panel \{[^}]*background: var\(--surface-primary\);/);
  });

  it("keeps input boxes on the main panel surface, not the card and div color", () => {
    const files = ["src/app/globals.css", "src/app/community-admin.css", "src/app/founder-admin.css", "src/app/moderation.css"];
    const offenders: string[] = [];

    for (const file of files) {
      const css = readFileSync(join(process.cwd(), file), "utf8").replace(/\r\n/g, "\n");
      const rule = /([^{}]+)\{([^{}]*)\}/g;
      let match: RegExpExecArray | null;
      while ((match = rule.exec(css))) {
        const selector = match[1].replace(/\/\*[\s\S]*?\*\//g, "").trim().replace(/\s+/g, " ");
        const body = match[2];
        const isField = /(^|[ ,>(])(input|textarea|select)([^a-z-]|$)/.test(selector);
        const backgrounds = [...body.matchAll(/background(?:-color)?\s*:\s*([^;]+);/g)].map((entry) => entry[1].trim());
        const hasDivTint = backgrounds.some((value) => /var\(--surface-secondary(?:-bg)?\)/.test(value));
        const hasHardcoded = backgrounds.some((value) => !/^(transparent|none|inherit|initial|unset|currentColor|var\()/i.test(value));
        if (isField && (hasDivTint || hasHardcoded)) {
          offenders.push(`${file}: ${selector}`);
        }
      }
    }

    expect(offenders).toEqual([]);
    const founderCss = readFileSync(join(process.cwd(), "src/app/founder-admin.css"), "utf8").replace(/\r\n/g, "\n");
    expect(founderCss).toMatch(/\.founder-admin-ad-preview \{[^}]*background: var\(--surface-primary-bg\);/);
    expect(founderCss).toMatch(/\[data-theme="light"\] \.founder-admin-ad-preview \{[^}]*background: var\(--surface-primary-bg\);/);
  });

  it("gives each customizable profile area its own popup text and click styles", () => {
    expect(Object.keys(profileCustomizationSectionDetails)).toEqual([
      "name",
      "header",
      "panel",
      "cards",
      "music"
    ]);
    expect(profileCustomizationSectionDetails.name.label).toBe("Profile name");
    expect(profileCustomizationSectionDetails.header.label).toBe("Header color, buttons, and comments");
    expect(profileCustomizationSectionDetails.music.note).toContain("Audius");
    for (const details of Object.values(profileCustomizationSectionDetails)) {
      expect(details.note.length).toBeGreaterThan(10);
    }

    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    expect(css).toContain(".profile-customizable {\n  position: relative;\n  cursor: pointer;\n}");
    expect(css).toContain(".profile-customize-handle {");
    expect(css).toContain(".profile-customization-dialog-panel.is-focused {\n  width: min(520px, 100%);\n}");
    expect(css).toContain(".profile-banner > .profile-customize-handle {");
  });

  it("tells you on hover what unlocks a color", () => {
    const freeHeader = profileHeaderBackgroundOptions.find((option) => option.value === "forest")!;
    const freePanel = profilePanelColorOptions.find((option) => option.value === "blue-tint")!;
    const orangeTint = profilePanelColorOptions.find((option) => option.value === "orange-tint")!;
    const founderHeader = profileHeaderBackgroundOptions.find((option) => option.value === "founder")!;
    const foundingMidnight = profilePanelColorOptions.find((option) => option.value === "midnight")!;
    const purpleSolid = profileCardsColorOptions.find((option) => option.value === "purple-solid")!;
    const sageName = profileNameColorOptions.find((option) => option.value === "sage")!;
    const eventGradient = profileHeaderBackgroundOptions.find((option) => option.value === "gradient-event-preview")!;
    const promotion = profileCardsColorOptions.find((option) => option.value === "promotion-preview")!;

    expect(getProfileCosmeticUnlockHint(freeHeader, noCosmeticEligibility)).toBe("Free for everyone");
    expect(getProfileCosmeticUnlockHint(freePanel, noCosmeticEligibility)).toBe("Free for everyone");
    expect(getProfileCosmeticUnlockHint(orangeTint, noCosmeticEligibility))
      .toBe("Locked · Requires the First Post badge · Publish 1 original post");
    expect(getProfileCosmeticUnlockHint(orangeTint, { earnedBadgeSlugs: ["first-post"], accountAgeDays: 0 }))
      .toBe("Unlocked by the First Post badge · Publish 1 original post");
    expect(getProfileCosmeticUnlockHint(founderHeader, noCosmeticEligibility))
      .toBe("Locked · Requires the Founder badge · Chosen by Nativ as a founder");
    expect(getProfileCosmeticUnlockHint(founderHeader, { earnedBadgeSlugs: ["founder"], accountAgeDays: 0 }))
      .toBe("Unlocked by the Founder badge · Chosen by Nativ as a founder");
    expect(getProfileCosmeticUnlockHint(foundingMidnight, noCosmeticEligibility))
      .toBe("Locked · Requires the Founding Member badge · Join as one of the first 1,000 members. Member rank is not tracked yet.");
    expect(getProfileCosmeticUnlockNote(foundingMidnight, noCosmeticEligibility)).toBe("Member rank is not tracked yet.");
    expect(getProfileCosmeticUnlockHint(foundingMidnight, { earnedBadgeSlugs: ["founding-member"], accountAgeDays: 0 }))
      .toBe("Unlocked by the Founding Member badge · Join as one of the first 1,000 members");
    expect(getProfileCosmeticUnlockNote(foundingMidnight, { earnedBadgeSlugs: ["founding-member"], accountAgeDays: 0 })).toBeNull();
    expect(getProfileCosmeticUnlockNote(founderHeader, noCosmeticEligibility)).toBeNull();
    expect(getProfileCosmeticUnlockNote(purpleSolid, noCosmeticEligibility))
      .toBe("Subscription time is not tracked across plans yet.");
    expect(getProfileCosmeticUnlockHint(sageName, { earnedBadgeSlugs: [], accountAgeDays: 100 }))
      .toBe("Locked · Unlocks at 1 year on Nativ · 265 days to go");
    expect(getProfileCosmeticUnlockHint(sageName, { earnedBadgeSlugs: [], accountAgeDays: 366, accountAgeYears: 1 }))
      .toBe("Unlocked at 1 year on Nativ");
    const coralName = profileNameColorOptions.find((option) => option.value === "coral")!;
    const solarCoralName = profileNameColorOptions.find((option) => option.value === "solar-coral")!;
    const decadeSilverName = profileNameColorOptions.find((option) => option.value === "decade-silver")!;
    const luminaryVioletName = profileNameColorOptions.find((option) => option.value === "luminary-violet")!;
    const cornerstoneJadeName = profileNameColorOptions.find((option) => option.value === "cornerstone-jade")!;
    const luminaryAzureName = profileNameColorOptions.find((option) => option.value === "luminary-azure")!;
    expect(getProfileCosmeticUnlockHint(coralName, noCosmeticEligibility))
      .toBe("Locked · Requires the Posting Legend badge · Publish 10,000 original posts");
    expect(getProfileCosmeticUnlockHint(coralName, { earnedBadgeSlugs: ["posts-10000"], accountAgeDays: 0 }))
      .toBe("Unlocked by the Posting Legend badge · Publish 10,000 original posts");
    expect(getProfileCosmeticUnlockHint(solarCoralName, noCosmeticEligibility))
      .toBe("Locked · Requires the Posting Luminary badge · Publish 50,000 original posts");
    expect(getProfileCosmeticUnlockHint(solarCoralName, { earnedBadgeSlugs: ["posts-50000"], accountAgeDays: 0 }))
      .toBe("Unlocked by the Posting Luminary badge · Publish 50,000 original posts");
    expect(getProfileCosmeticUnlockHint(decadeSilverName, noCosmeticEligibility))
      .toBe("Locked · Requires the Ten Years badge · Have an account for 10 full years");
    expect(getProfileCosmeticUnlockHint(luminaryVioletName, noCosmeticEligibility))
      .toBe("Locked · Requires the Conversation Luminary badge · Post 10,000 comments");
    expect(getProfileCosmeticUnlockHint(cornerstoneJadeName, noCosmeticEligibility))
      .toBe("Locked · Requires the Community Cornerstone badge · Post in communities 1,000 times");
    expect(getProfileCosmeticUnlockHint(luminaryAzureName, noCosmeticEligibility))
      .toBe("Locked · Requires the Daily Picture Luminary badge · Share 365 Daily Pictures");
    expect(getProfileCosmeticUnlockHint(eventGradient, noCosmeticEligibility))
      .toBe("Locked · Unlocks during the Nativ launch event");
    expect(getProfileCosmeticUnlockHint(eventGradient, { ...noCosmeticEligibility, eligibleEventIds: ["nativ-launch"] }))
      .toBe("Unlocked during the Nativ launch event");
    expect(getProfileCosmeticUnlockHint(promotion, noCosmeticEligibility))
      .toBe("Locked · Given by Nativ as a community thank-you");
    expect(getProfileCosmeticUnlockHint(promotion, { ...noCosmeticEligibility, freePromotionGrantIds: ["community-thank-you"] }))
      .toBe("Given by Nativ as a community thank-you");
  });

  it("hides locked choices in normal mode and shows every choice for the founder debug account", () => {
    const catalogs = [profileNameColorOptions, profileHeaderBackgroundOptions, profilePanelColorOptions, profileCardsColorOptions];
    const founderEligibility = { ...noCosmeticEligibility, allCosmeticsUnlocked: true };
    for (const options of catalogs) {
      const visibleOptions = getVisibleProfileCosmeticOptions(options, noCosmeticEligibility);
      for (const option of options) {
        if (option.unlock) {
          expect(visibleOptions, option.value).not.toContain(option);
          expect(getProfileCosmeticStatus(option, noCosmeticEligibility), option.value).toBe("locked");
          const rule = getProfileCosmeticUnlockDescription(option.unlock);
          expect(rule, option.value).not.toBe("");
          expect(rule, option.value).not.toMatch(/event eligibility|free promotion grant/i);
        } else {
          expect(visibleOptions, option.value).toContain(option);
          expect(getProfileCosmeticStatus(option, noCosmeticEligibility), option.value).toBe("available");
        }
      }

      const founderOptions = getVisibleProfileCosmeticOptions(options, founderEligibility);
      expect(founderOptions).toEqual(options);
      for (const option of founderOptions) {
        expect(getProfileCosmeticStatus(option, founderEligibility), option.value).toBe("available");
      }
    }

    const eventGradient = profileHeaderBackgroundOptions.find((option) => option.value === "gradient-event-preview")!;
    const promotion = profileCardsColorOptions.find((option) => option.value === "promotion-preview")!;
    expect(getProfileCosmeticUnlockDescription(eventGradient.unlock)).toBe("Unlocks during the Nativ launch event");
    expect(getProfileCosmeticUnlockDescription(promotion.unlock)).toBe("Given by Nativ as a community thank-you");
    expect(getProfileCosmeticStatus(eventGradient, { ...noCosmeticEligibility, eligibleEventIds: ["nativ-launch"] })).toBe("available");
    expect(getProfileCosmeticStatus(promotion, { ...noCosmeticEligibility, freePromotionGrantIds: ["community-thank-you"] })).toBe("available");
  });

  it("keeps unreleased developer previews hidden outside the catalog", () => {
    const unreleasedOption: ProfileColorOption<string> = {
      value: "future-preview",
      label: "Future Preview",
      swatch: "#000000",
      unlock: { method: "event-eligibility", eventId: "future-event" },
      unreleased: true
    };
    const founderEligibility = { ...noCosmeticEligibility, allCosmeticsUnlocked: true };
    expect(getVisibleProfileCosmeticOptions([unreleasedOption], noCosmeticEligibility)).toEqual([]);
    expect(getVisibleProfileCosmeticOptions([unreleasedOption], founderEligibility)).toEqual([]);
    expect(getVisibleProfileCosmeticOptions([unreleasedOption], noCosmeticEligibility, true)).toEqual([unreleasedOption]);
    expect(getProfileCosmeticStatus(unreleasedOption, noCosmeticEligibility)).toBe("unreleased");
    expect(getProfileCosmeticStatus(unreleasedOption, founderEligibility)).toBe("unreleased");
    expect(getProfileCosmeticUnlockHint(unreleasedOption, noCosmeticEligibility))
      .toBe("Unreleased · Unlocks through a Nativ event");
  });

  it("explains every cosmetic unlock with its exact badge or account-age rule", () => {
    const founderHeader = profileHeaderBackgroundOptions.find((option) => option.value === "founder")!;
    const founderName = profileNameColorOptions.find((option) => option.value === "gold")!;
    const sageName = profileNameColorOptions.find((option) => option.value === "sage")!;
    const foundingMidnight = profilePanelColorOptions.find((option) => option.value === "midnight")!;
    const supporterPlum = profileCardsColorOptions.find((option) => option.value === "plum")!;

    expect(getProfileCosmeticUnlockDescription(founderHeader.unlock))
      .toBe("Requires the Founder badge · Chosen by Nativ as a founder");
    expect(getProfileCosmeticUnlockDescription(founderName.unlock))
      .toBe("Requires the Founder badge · Chosen by Nativ as a founder");
    expect(getProfileCosmeticUnlockDescription(foundingMidnight.unlock))
      .toBe("Requires the Founding Member badge · Join as one of the first 1,000 members");
    expect(getProfileCosmeticUnlockDescription(supporterPlum.unlock))
      .toBe("Requires the Early Supporter badge · Subscribe as one of the first 100 subscribers");
    expect(getProfileCosmeticUnlockDescription(sageName.unlock, { accountAgeDays: 100 }))
      .toBe("Unlocks at 1 year on Nativ · 265 days to go");
    expect(getProfileCosmeticUnlockDescription(sageName.unlock, { accountAgeDays: 364 }))
      .toBe("Unlocks at 1 year on Nativ · 1 day to go");
    expect(getProfileCosmeticUnlockDescription(sageName.unlock, { accountAgeDays: 365 }))
      .toBe("Unlocked at 1 year on Nativ");
    expect(getProfileCosmeticUnlockDescription(sageName.unlock, { accountAgeDays: 365, accountAgeYears: 0 }))
      .toBe("Unlocks at 1 year on Nativ · 1 day to go");
    expect(getProfileCosmeticUnlockDescription(sageName.unlock, { accountAgeDays: 366, accountAgeYears: 1 }))
      .toBe("Unlocked at 1 year on Nativ");
    expect(getProfileCosmeticUnlockDescription(undefined)).toBe("");
  });

  it("supports event, free-promotion, and account-age unlock metadata without granting eligibility", () => {
    const testOption = (unlock: NonNullable<ProfileColorOption<string>["unlock"]>) => ({
      value: "future-cosmetic",
      label: "Future cosmetic",
      swatch: "#000000",
      unlock
    });
    const eventOption = testOption({ method: "event-eligibility", eventId: "nativ-launch" });
    const promotionOption = testOption({ method: "free-promotion", grantId: "community-thank-you" });
    const ageOption = testOption({ method: "account-age", days: 365 });

    expect(getProfileCosmeticStatus(eventOption, noCosmeticEligibility)).toBe("locked");
    expect(getProfileCosmeticStatus(eventOption, { ...noCosmeticEligibility, eligibleEventIds: ["nativ-launch"] })).toBe("available");
    expect(getProfileCosmeticStatus(promotionOption, noCosmeticEligibility)).toBe("locked");
    expect(getProfileCosmeticStatus(promotionOption, { ...noCosmeticEligibility, freePromotionGrantIds: ["community-thank-you"] })).toBe("available");
    expect(getProfileCosmeticStatus(ageOption, { ...noCosmeticEligibility, accountAgeDays: 364 })).toBe("locked");
    expect(getProfileCosmeticStatus(ageOption, { ...noCosmeticEligibility, accountAgeDays: 365 })).toBe("available");
  });

  it("shows unlocked options in the temporary catalog preview without changing rewards", () => {
    const ownerEligibility = { ...noCosmeticEligibility, earnedBadgeSlugs: ["first-post"] as const };
    const optionsIncludingHidden = getVisibleProfileCosmeticOptions(
      profileHeaderBackgroundOptions,
      ownerEligibility,
      true
    );
    const founderOption = optionsIncludingHidden.find((option) => option.value === "founder")!;
    const eventOption = optionsIncludingHidden.find((option) => option.value === "gradient-event-preview")!;

    expect(optionsIncludingHidden).toContain(founderOption);
    expect(optionsIncludingHidden).toContain(eventOption);
    expect(getProfileCosmeticStatus(founderOption, ownerEligibility)).toBe("locked");
    expect(getProfileCosmeticStatus(eventOption, ownerEligibility)).toBe("locked");
    expect(ownerEligibility.earnedBadgeSlugs).toEqual(["first-post"]);
    expect(isProfileColorUnlocked(founderOption, ownerEligibility)).toBe(false);
  });

  it("unlocks every cosmetic for the founder debug account without granting it to others", () => {
    const founderEligibility = { ...noCosmeticEligibility, allCosmeticsUnlocked: true };
    const foundingMidnight = profilePanelColorOptions.find((option) => option.value === "midnight")!;
    const sageName = profileNameColorOptions.find((option) => option.value === "sage")!;

    expect(getProfileCosmeticStatus(foundingMidnight, noCosmeticEligibility)).toBe("locked");
    expect(getProfileCosmeticStatus(foundingMidnight, founderEligibility)).toBe("available");
    expect(isProfileColorUnlocked(foundingMidnight, founderEligibility)).toBe(true);
    expect(getProfileCosmeticUnlockHint(foundingMidnight, founderEligibility))
      .toBe("Unlocked by the Founding Member badge · Join as one of the first 1,000 members");
    expect(getProfileCosmeticUnlockNote(foundingMidnight, founderEligibility)).toBeNull();
    expect(getProfileCosmeticStatus(sageName, founderEligibility)).toBe("available");
    expect(getProfileCosmeticUnlockHint(sageName, founderEligibility))
      .toBe("Unlocked at 1 year on Nativ");
  });

  it("requires an explicit development-only environment flag for the catalog preview", () => {
    expect(isDeveloperCosmeticsPreviewEnabled("development", "1")).toBe(true);
    expect(isDeveloperCosmeticsPreviewEnabled("development", undefined)).toBe(false);
    expect(isDeveloperCosmeticsPreviewEnabled("production", "1")).toBe(false);
  });

  it("keeps every Nativ swatch on the true default color after a color is chosen", () => {
    expect(profileNameColorOptions.find((option) => option.value === "nativ")?.swatch).toBe("var(--text-primary)");
    expect(profileHeaderBackgroundOptions.find((option) => option.value === "forest")?.swatch).toBe("var(--profile-header-default-gradient)");
    expect(profilePanelColorOptions.find((option) => option.value === "default")?.swatch).toBe("var(--surface-primary-default)");
    expect(profileCardsColorOptions.find((option) => option.value === "default")?.swatch).toBe("var(--surface-secondary-default)");
    expect(profilePanelColorBackgrounds.default).toBe("var(--surface-primary-default)");
    expect(profileCardsColorBackgrounds.default).toBe("var(--surface-secondary-default)");

    // The fixed default tokens keep the theme values in both themes, and the
    // live surface tokens alias them so a runtime override never moves them.
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    expect(css).toContain("--surface-primary-default: rgba(16, 43, 73, 0.975);");
    expect(css).toContain("--surface-secondary-default: rgba(29, 48, 67, 0.96);");
    expect(css).toContain("--surface-primary: var(--surface-primary-default);");
    expect(css).toContain("--surface-secondary: var(--surface-secondary-default);");
    expect(css).toContain("--surface-primary-default: rgba(255, 253, 248, 0.95);");
    expect(css).toContain("--surface-secondary-default: rgba(241, 236, 227, 0.92);");
  });

  it("keeps defaults available in their catalogs", () => {
    const defaults = buildProfileCustomization();
    expect(profileHeaderBackgroundOptions.find((option) => option.value === defaults.background)?.swatch).toBe("var(--profile-header-default-gradient)");
    expect(isProfileColorUnlocked(profileNameColorOptions.find((option) => option.value === defaults.nameColor)!, noCosmeticEligibility)).toBe(true);
    expect(isProfileColorUnlocked(profileHeaderBackgroundOptions.find((option) => option.value === defaults.background)!, noCosmeticEligibility)).toBe(true);
    expect(isProfileColorUnlocked(profilePanelColorOptions.find((option) => option.value === defaults.profilePanelColor)!, noCosmeticEligibility)).toBe(true);
    expect(isProfileColorUnlocked(profileCardsColorOptions.find((option) => option.value === defaults.profileCardsColor)!, noCosmeticEligibility)).toBe(true);
  });

  it("awards live community, Daily Picture, and subscription badges from activity", () => {
    expect(getProfileBadges({
      createdAt: "2026-02-01T00:00:00Z",
      now: new Date("2026-03-01T00:00:00Z"),
      communityDiscussionCount: 25,
      promptResponseCount: 7,
      activeSubscription: true,
      subscriptionDays: 30
    }).map((badge) => badge.slug)).toEqual([
      "community-member", "community-regular", "first-prompt", "prompt-regular", "ad-free-supporter", "one-month-supporting"
    ]);
  });

  it("tracks progress toward each measurable badge rule", () => {
    const progress = getProfileBadgeProgress({
      createdAt: "2025-12-26T00:00:00Z",
      now: new Date("2026-12-26T00:00:00Z"),
      postCount: 12,
      commentCount: 49,
      communityDiscussionCount: 3,
      promptResponseCount: 1,
      activeSubscription: true,
      subscriptionDays: 10
    });
    const bySlug = new Map(progress.map((entry) => [entry.badge.slug, entry]));

    expect(bySlug.get("early-member")?.earned).toBe(true);
    expect(bySlug.get("one-year")?.earned).toBe(true);
    expect(formatBadgeProgress(bySlug.get("one-year")!)).toBe("1 of 1 year");
    expect(bySlug.get("five-years")?.earned).toBe(false);
    expect(formatBadgeProgress(bySlug.get("five-years")!)).toBe("1 of 5 years");
    expect(bySlug.get("ten-years")?.earned).toBe(false);
    expect(formatBadgeProgress(bySlug.get("ten-years")!)).toBe("1 of 10 years");
    expect(bySlug.get("first-post")?.earned).toBe(true);
    expect(formatBadgeProgress(bySlug.get("first-post")!)).toBe("1 of 1 post");
    expect(bySlug.get("posts-100")?.earned).toBe(false);
    expect(formatBadgeProgress(bySlug.get("posts-100")!)).toBe("12 of 100 posts");
    expect(formatBadgeProgress(bySlug.get("posts-50000")!)).toBe("12 of 50,000 posts");
    expect(bySlug.get("active-conversationalist")?.earned).toBe(false);
    expect(formatBadgeProgress(bySlug.get("active-conversationalist")!)).toBe("49 of 50 comments");
    expect(formatBadgeProgress(bySlug.get("conversation-legend")!)).toBe("49 of 1,000 comments");
    expect(formatBadgeProgress(bySlug.get("conversation-luminary")!)).toBe("49 of 10,000 comments");
    expect(bySlug.get("community-member")?.earned).toBe(true);
    expect(bySlug.get("community-regular")?.earned).toBe(false);
    expect(formatBadgeProgress(bySlug.get("community-regular")!)).toBe("3 of 25 community posts");
    expect(formatBadgeProgress(bySlug.get("community-pillar")!)).toBe("3 of 500 community posts");
    expect(formatBadgeProgress(bySlug.get("community-cornerstone")!)).toBe("3 of 1,000 community posts");
    expect(bySlug.get("first-prompt")?.earned).toBe(true);
    expect(bySlug.get("prompt-regular")?.earned).toBe(false);
    expect(formatBadgeProgress(bySlug.get("prompt-regular")!)).toBe("1 of 7 Daily Pictures");
    expect(formatBadgeProgress(bySlug.get("prompt-legend")!)).toBe("1 of 100 Daily Pictures");
    expect(formatBadgeProgress(bySlug.get("prompt-luminary")!)).toBe("1 of 365 Daily Pictures");
    expect(bySlug.get("ad-free-supporter")?.earned).toBe(true);
    expect(bySlug.get("one-month-supporting")?.earned).toBe(false);
    expect(bySlug.get("one-month-supporting")?.current).toBeNull();
    expect(formatBadgeProgress(bySlug.get("one-month-supporting")!)).toBeNull();
    expect(bySlug.get("one-month-supporting")?.note).toBe("Subscription time is not tracked across plans yet.");
    expect(bySlug.get("three-years-supporting")?.note).toBe("Subscription time is not tracked across plans yet.");
    expect(formatBadgeProgress(bySlug.get("three-years-supporting")!)).toBeNull();
    expect(bySlug.get("founding-member")?.earned).toBe(false);
    expect(bySlug.get("founding-member")?.current).toBeNull();
    expect(bySlug.get("founding-member")?.note).toBe("Member rank is not tracked yet.");
    expect(formatBadgeProgress(bySlug.get("founding-member")!)).toBeNull();
    expect(bySlug.get("early-member")?.note).toBeNull();
  });

  it("counts a member rank and subscriber rank only inside their cutoffs", () => {
    const beforeCutoff = getProfileBadgeProgress({
      createdAt: "2026-02-01T00:00:00Z",
      now: new Date("2026-03-01T00:00:00Z"),
      memberRank: 1000,
      subscriberRank: 100
    });
    const afterCutoff = getProfileBadgeProgress({
      createdAt: "2026-02-01T00:00:00Z",
      now: new Date("2026-03-01T00:00:00Z"),
      memberRank: 1001,
      subscriberRank: 101
    });

    expect(beforeCutoff.find((entry) => entry.badge.slug === "founding-member")?.earned).toBe(true);
    expect(beforeCutoff.find((entry) => entry.badge.slug === "early-supporter")?.earned).toBe(true);
    expect(afterCutoff.find((entry) => entry.badge.slug === "founding-member")?.earned).toBe(false);
    expect(afterCutoff.find((entry) => entry.badge.slug === "early-supporter")?.earned).toBe(false);
    expect(afterCutoff.find((entry) => entry.badge.slug === "early-member")?.note)
      .toBe("The cutoff date has passed.");
    expect(afterCutoff.find((entry) => entry.badge.slug === "founding-member")?.note)
      .toBe("Member rank is not tracked yet.");
    expect(afterCutoff.find((entry) => entry.badge.slug === "early-supporter")?.note)
      .toBe("Subscriber order is not tracked yet.");
    expect(beforeCutoff.find((entry) => entry.badge.slug === "founding-member")?.note).toBeNull();
  });

  it("keeps badge mechanics healthy and non-addictive", () => {
    expect(isHealthyBadgeSystem()).toBe(true);
    expect(getThemeStyle("midnight")).toMatchObject({
      label: "Midnight"
    });
  });
});
