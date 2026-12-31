import type { AuthSession } from "./auth-session";
import { isFounderAdmin } from "./founder-admin";
import {
  badgeCatalog,
  getAccountAgeDays,
  getCompletedAccountYears,
  getProfileBadgeProgress,
  resolveProfileNameColor,
  type NameColor,
  type ProfileBadgeActivity,
  type ProfileBadgeProgress,
  type ProfileCosmeticEligibility
} from "./personalization";

export type ViewerBadge = ProfileBadgeProgress["badge"];

export type ViewerBadgeState = {
  viewerBadges: ViewerBadge[];
  /** Founder-only list of every badge rule. Empty for other accounts. */
  badgeGuideEntries: ProfileBadgeProgress[];
  cosmeticEligibility: ProfileCosmeticEligibility;
  nameColor: NameColor;
  /** True only for the primary founder account. Unlock details stay secret. */
  canViewUnlockDetails: boolean;
};

export const EMPTY_VIEWER_BADGE_STATE: ViewerBadgeState = {
  viewerBadges: [],
  badgeGuideEntries: [],
  cosmeticEligibility: {
    earnedBadgeSlugs: [],
    accountAgeDays: 0,
    accountAgeYears: 0
  },
  nameColor: "nativ",
  canViewUnlockDetails: false
};

/**
 * Builds the signed-in viewer's badge state. The primary founder account gets
 * every badge, every badge rule, and every released cosmetic option for
 * debugging. Other accounts see only their earned badges and unlocked options.
 */
export function buildViewerBadgeState({
  user,
  activity,
  selectedNameColor
}: {
  user: Pick<AuthSession, "id" | "email">;
  activity: ProfileBadgeActivity;
  selectedNameColor: NameColor;
}): ViewerBadgeState {
  const isFounder = isFounderAdmin(user);
  const now = activity.now ?? new Date();
  const badgeProgress = getProfileBadgeProgress(activity);
  const viewerBadges: ViewerBadge[] = isFounder
    ? badgeCatalog.map((badge) => badge)
    : badgeProgress
        .filter((entry) => entry.earned)
        .map((entry) => entry.badge);
  const cosmeticEligibility: ProfileCosmeticEligibility = {
    earnedBadgeSlugs: viewerBadges.map((badge) => badge.slug),
    accountAgeDays: getAccountAgeDays(activity.createdAt, now),
    accountAgeYears: getCompletedAccountYears(activity.createdAt, now),
    ...(isFounder ? { allCosmeticsUnlocked: true } : {})
  };

  return {
    viewerBadges,
    badgeGuideEntries: isFounder
      ? badgeProgress.map((entry) => ({
          ...entry,
          // The founder debug account has every badge unlocked. Keep the
          // requirement, reward, and rule note, and drop normal-rule progress.
          earned: true,
          current: null,
          target: null,
          unit: null
        }))
      : [],
    cosmeticEligibility,
    nameColor: resolveProfileNameColor(selectedNameColor, cosmeticEligibility),
    canViewUnlockDetails: isFounder
  };
}
