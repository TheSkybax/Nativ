import { describe, expect, it } from "vitest";
import { demoBadgeAsOf, demoPostCounts, demoSponsoredPost, demoUsers } from "./demo-data";
import { buildSession } from "./auth-session";
import { communityPeople } from "./demo-people";
import {
  createDerivedProfile,
  createKnownPersonProfile,
  demoProfiles,
  resolveProfileQuery
} from "./demo-profiles";
import {
  getCompletedAccountYears,
  getProfileCosmeticStatus,
  profileCardsColorOptions,
  profileHeaderBackgroundOptions,
  profileNameColorOptions,
  profilePanelColorOptions
} from "./personalization";
import { getSeededHeaderTheme, getSeededProfileCustomization } from "./profile-customization-seed";

describe("demo profiles", () => {
  it("gives every seeded demo account a profile, including the new mock accounts", () => {
    expect(demoProfiles.map((profile) => profile.account.id)).toEqual(
      demoUsers.map((user) => user.id)
    );

    const accounts = new Map(
      demoProfiles.map((profile) => [profile.account.id, profile.account])
    );
    expect(accounts.get("user-4")).toMatchObject({
      displayName: "Field Notes",
      username: "fieldnotes",
      verified: false
    });
    expect(accounts.get("user-5")).toMatchObject({
      displayName: "Studio North",
      verified: true,
      verificationType: "creator"
    });
    expect(accounts.get("user-6")).toMatchObject({
      displayName: "Horizon Labs",
      verified: false
    });
  });

  it("keeps the sponsored post as an ad from a brand instead of a user", () => {
    expect(demoSponsoredPost).toMatchObject({
      id: "post-4",
      authorId: "ad-mosaic",
      isAd: true,
      ad: {
        brandName: "Mosaic",
        avatar: "MO",
        productName: "Mosaic Studio",
        ctaLabel: "Learn more"
      }
    });
    expect(demoSponsoredPost.ad.brandUrl).toBe("/brand/mosaic/index.html");
    expect(demoSponsoredPost.ad.productUrl).toBe("/brand/mosaic/index.html#studio");
    expect(demoUsers.some((user) => user.id === demoSponsoredPost.authorId)).toBe(false);
    expect(demoProfiles.some((profile) => profile.account.id === demoSponsoredPost.authorId)).toBe(false);
    expect(resolveProfileQuery(demoProfiles, "ad-mosaic")).toBeUndefined();
    expect(resolveProfileQuery(demoProfiles, "mosaic")).toBeUndefined();
  });

  it("keeps the founder profile verified so outsiders see the real account", () => {
    const founder = resolveProfileQuery(demoProfiles, "user-1");

    expect(founder?.account).toMatchObject({
      displayName: "Calvin M.",
      username: "calvinm",
      verified: true,
      verificationType: "founder",
      joinedLabel: "Joined August 2024"
    });
    expect(founder?.posts.map((post) => post.id)).toEqual(["post-1"]);
    expect(founder?.badges.some((badge) => badge.slug === "founder")).toBe(true);
    expect(founder?.visibleBadgeSlugs).toContain("founder");
  });

  it("keeps each profile's post history authored by that account and leaves ads out", () => {
    for (const profile of demoProfiles) {
      expect(profile.posts.length, profile.account.id).toBeGreaterThan(0);
      expect(profile.posts.every((post) => post.authorId === profile.account.id)).toBe(true);
      expect(profile.posts.some((post) => post.isAd)).toBe(false);
    }

    const creator = resolveProfileQuery(demoProfiles, "user-5");
    expect(creator?.posts.some((post) => post.id === "discovery-extra-01")).toBe(true);
  });

  it("keeps community posts out of profile histories", () => {
    for (const profile of demoProfiles) {
      expect(profile.posts.some((post) => post.communityId)).toBe(false);
    }

    const maya = resolveProfileQuery(demoProfiles, "user-3");
    expect(maya?.posts.some((post) => post.id === "post-3")).toBe(false);
  });

  it("keeps every seeded profile color unlockable by its own badges and account age", () => {
    const now = new Date(demoBadgeAsOf);
    for (const profile of demoProfiles) {
      const eligibility = {
        earnedBadgeSlugs: profile.badges.map((badge) => badge.slug),
        accountAgeDays: profile.accountAgeDays,
        accountAgeYears: getCompletedAccountYears(profile.account.createdAt, now)
      };
      const checks = [
        ["name color", profileNameColorOptions.find((option) => option.value === profile.customization.nameColor)],
        ["header", profileHeaderBackgroundOptions.find((option) => option.value === profile.customization.background)],
        ["main panel", profilePanelColorOptions.find((option) => option.value === profile.customization.profilePanelColor)],
        ["card panels", profileCardsColorOptions.find((option) => option.value === profile.customization.profileCardsColor)]
      ] as const;
      for (const [label, option] of checks) {
        if (!option) {
          throw new Error(`Missing ${label} option for ${profile.account.id}`);
        }
        expect(getProfileCosmeticStatus(option, eligibility), `${profile.account.id} ${label}`).toBe("available");
      }
    }
  });

  it("keeps seeded profile colors and comment themes in step with the shared seed", () => {
    for (const profile of demoProfiles) {
      const seed = getSeededProfileCustomization(profile.account.id);
      expect(profile.customization.nameColor, profile.account.id).toBe(seed.nameColor);
      expect(profile.customization.background, profile.account.id).toBe(seed.background);
      expect(profile.customization.profilePanelColor, profile.account.id).toBe(seed.profilePanelColor);
      expect(profile.customization.profileCardsColor, profile.account.id).toBe(seed.profileCardsColor);
      expect(getSeededHeaderTheme(profile.account.id), profile.account.id).toBe(seed.background);
    }
    expect(getSeededHeaderTheme("user-2")).toBe("sunset");
    expect(getSeededHeaderTheme("user-5")).toBe("gradient-blue");
    expect(getSeededHeaderTheme("new-account")).toBe("forest");
  });

  it("keeps demo post totals for badge eligibility while profile posts stay live", () => {
    const studio = resolveProfileQuery(demoProfiles, "user-5");

    expect(studio?.posts.length).toBeLessThan(demoPostCounts["user-5"] ?? 0);
    expect(studio?.badges.some((badge) => badge.slug === "posts-100")).toBe(true);
  });

  it("resolves profile deep links by id or username, ignoring case and spacing", () => {
    expect(resolveProfileQuery(demoProfiles, "user-5")?.account.displayName).toBe("Studio North");
    expect(resolveProfileQuery(demoProfiles, " STUDIONORTH ")?.account.id).toBe("user-5");
    expect(resolveProfileQuery(demoProfiles, "horizon-labs")?.account.id).toBe("user-6");
    expect(resolveProfileQuery(demoProfiles, "not-a-user")).toBeUndefined();
    expect(resolveProfileQuery(demoProfiles, null)).toBeUndefined();
    expect(resolveProfileQuery(demoProfiles, "  ")).toBeUndefined();
  });

  it("resolves demo usernames before a derived viewer with the same username", () => {
    const viewer = buildSession("fieldnotes@example.com");
    const derived = createDerivedProfile(viewer);
    const sessionProfiles = [...demoProfiles, derived];

    expect(resolveProfileQuery(sessionProfiles, "fieldnotes")?.account.id).toBe("user-4");
    expect(resolveProfileQuery(sessionProfiles, derived.account.id)?.account.id).toBe(derived.account.id);
  });

  it("builds a viewable profile for a community name", () => {
    const person = communityPeople[0];
    const profile = createKnownPersonProfile(person);

    expect(profile.account).toMatchObject({
      id: person.userId,
      username: person.username,
      displayName: person.displayName,
      avatar: person.avatar,
      verified: false
    });
    expect(profile.posts).toEqual([]);
    expect(profile.badges).toEqual([]);
    expect(resolveProfileQuery([profile], person.userId)?.account.id).toBe(
      person.userId
    );
    expect(resolveProfileQuery([profile], person.username)?.account.id).toBe(
      person.userId
    );
  });

  it("derives an empty unverified profile for an email-only account", () => {
    const viewer = buildSession("fieldnotes@example.com");
    const profile = createDerivedProfile(viewer);

    expect(profile.account.id).toBe(viewer.id);
    expect(profile.account.verified).toBe(false);
    expect(profile.account.joinedLabel).toBe("Joined this month");
    expect(profile.posts).toEqual([]);
    expect(profile.badges).toEqual([]);
    expect(profile.visibleBadgeSlugs).toEqual([]);
  });
});
