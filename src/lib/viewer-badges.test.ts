import { describe, expect, it } from "vitest";
import {
  VERIFIED_DEMO_EMAIL,
  VERIFIED_DEMO_USER_ID,
  VERIFIED_PERSON_DEMO_EMAIL
} from "./auth-session";
import { badgeCatalog, type ProfileBadgeActivity } from "./personalization";
import { buildViewerBadgeState, EMPTY_VIEWER_BADGE_STATE } from "./viewer-badges";

const founder = { id: VERIFIED_DEMO_USER_ID, email: VERIFIED_DEMO_EMAIL };
const maya = { id: "user-3", email: VERIFIED_PERSON_DEMO_EMAIL };
const now = new Date("2026-12-29T00:00:00Z");

function activity(overrides: Partial<ProfileBadgeActivity> = {}): ProfileBadgeActivity {
  return {
    createdAt: "2024-08-18T00:00:00Z",
    now,
    postCount: 18,
    assignedBadgeSlugs: ["founder"],
    ...overrides
  };
}

describe("viewer badge state", () => {
  it("unlocks every badge and cosmetic and shows all rules for the founder account", () => {
    const state = buildViewerBadgeState({
      user: founder,
      activity: activity(),
      selectedNameColor: "silver"
    });

    expect(state.canViewUnlockDetails).toBe(true);
    expect(state.viewerBadges).toHaveLength(badgeCatalog.length);
    expect(state.viewerBadges.map((badge) => badge.slug)).toEqual(
      badgeCatalog.map((badge) => badge.slug)
    );
    expect(state.badgeGuideEntries).toHaveLength(badgeCatalog.length);
    expect(state.badgeGuideEntries.every((entry) => entry.earned)).toBe(true);
    expect(
      state.badgeGuideEntries.every(
        (entry) => entry.current === null && entry.target === null && entry.unit === null
      )
    ).toBe(true);
    expect(state.badgeGuideEntries.map((entry) => entry.badge.requirement)).toEqual(
      badgeCatalog.map((badge) => badge.requirement)
    );
    expect(
      state.badgeGuideEntries.find((entry) => entry.badge.slug === "founding-member")?.note
    ).toBe("Member rank is not tracked yet.");
    expect(state.cosmeticEligibility.allCosmeticsUnlocked).toBe(true);
    expect(state.cosmeticEligibility.earnedBadgeSlugs).toHaveLength(badgeCatalog.length);
    // Founder debug keeps solid name colors usable instead of replacing them.
    expect(state.nameColor).toBe("silver");
  });

  it("keeps unlock details and extra badges away from normal accounts", () => {
    const state = buildViewerBadgeState({
      user: maya,
      activity: activity({
        createdAt: "2026-12-20T00:00:00Z",
        postCount: 0,
        assignedBadgeSlugs: []
      }),
      selectedNameColor: "nativ"
    });

    expect(state.canViewUnlockDetails).toBe(false);
    expect(state.badgeGuideEntries).toEqual([]);
    expect(state.cosmeticEligibility.allCosmeticsUnlocked).toBeUndefined();
    expect(state.viewerBadges).toEqual([]);
    expect(state.nameColor).toBe("nativ");
  });

  it("does not treat an account with a granted Founder badge as the founder account", () => {
    const state = buildViewerBadgeState({
      user: { id: "user-2", email: "dragonfire@nativ.app" },
      activity: activity({
        createdAt: "2026-12-20T00:00:00Z",
        postCount: 1,
        assignedBadgeSlugs: ["founder"]
      }),
      selectedNameColor: "gold"
    });

    expect(state.canViewUnlockDetails).toBe(false);
    expect(state.badgeGuideEntries).toEqual([]);
    expect(state.cosmeticEligibility.allCosmeticsUnlocked).toBeUndefined();
    expect(state.viewerBadges.map((badge) => badge.slug)).toContain("founder");
    expect(state.viewerBadges).toHaveLength(2);
    expect(state.nameColor).toBe("gold");
  });

  it("still resolves earned top-rank name colors for normal accounts", () => {
    const base = buildViewerBadgeState({
      user: maya,
      activity: activity({
        createdAt: "2026-12-20T00:00:00Z",
        postCount: 10000,
        assignedBadgeSlugs: ["posts-10000"]
      }),
      selectedNameColor: "coral"
    });
    const upgraded = buildViewerBadgeState({
      user: maya,
      activity: activity({
        createdAt: "2026-12-20T00:00:00Z",
        postCount: 50000,
        assignedBadgeSlugs: ["posts-10000", "posts-50000"]
      }),
      selectedNameColor: "coral"
    });

    expect(base.nameColor).toBe("coral");
    expect(upgraded.nameColor).toBe("solar-coral");
    expect(upgraded.canViewUnlockDetails).toBe(false);
  });

  it("provides a safe empty state for signed-out visitors", () => {
    expect(EMPTY_VIEWER_BADGE_STATE).toMatchObject({
      viewerBadges: [],
      badgeGuideEntries: [],
      canViewUnlockDetails: false,
      nameColor: "nativ"
    });
    expect(EMPTY_VIEWER_BADGE_STATE.cosmeticEligibility.allCosmeticsUnlocked).toBeUndefined();
  });
});
