"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useAdFree } from "@/components/ad-free-provider";
import { useAuth } from "@/components/auth-provider";
import { useDailyPicture } from "@/components/daily-picture-provider";
import { usePostComments } from "@/components/post-comments-provider";
import { usePostMutations } from "@/components/post-mutations-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { useFounderGrantIds } from "@/components/use-founder-grants";
import {
  demoBadgeAssignments,
  demoPostCounts,
  demoUsers
} from "@/lib/demo-data";
import { getViewerBadgeActivity } from "@/lib/profile-badge-activity";
import type { BadgeSlug } from "@/lib/personalization";
import {
  buildViewerBadgeState,
  EMPTY_VIEWER_BADGE_STATE,
  type ViewerBadgeState
} from "@/lib/viewer-badges";

const ViewerBadgeContext = createContext<ViewerBadgeState | null>(null);

/**
 * Keeps the signed-in viewer's badge progress and effective name color in one
 * place. Every page shares it, so a newly earned top badge upgrades the name
 * color immediately, even before the profile page opens.
 *
 * The primary founder account gets every badge and every released cosmetic
 * option for debugging. Unlock details and badge rules stay visible only to
 * that account.
 */
export function ViewerBadgeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const founderGrantIds = useFounderGrantIds();
  const { localPosts } = usePostMutations();
  const { getAuthoredCommentCount } = usePostComments();
  const daily = useDailyPicture();
  const adFree = useAdFree();
  const { nameColor: selectedNameColor } = useProfileAppearance();

  let state: ViewerBadgeState;
  if (!user) {
    state = { ...EMPTY_VIEWER_BADGE_STATE, nameColor: selectedNameColor };
  } else {
    const now = new Date();
    const demoUser = demoUsers.find((entry) => entry.id === user.id);
    const createdAt = user.createdAt ?? demoUser?.createdAt ?? now.toISOString();
    const seededBadges: readonly BadgeSlug[] = demoBadgeAssignments[user.id] ?? [];
    const assignedBadgeSlugs: readonly BadgeSlug[] =
      founderGrantIds.includes(user.id) && !seededBadges.includes("founder")
        ? ["founder", ...seededBadges]
        : seededBadges;
    const activity = getViewerBadgeActivity({
      profileId: user.id,
      createdAt,
      assignedBadgeSlugs,
      basePostCount: demoPostCounts[user.id] ?? 0,
      localPosts,
      commentCount: getAuthoredCommentCount(user.id),
      hasTodayPicture: daily.todayPost !== null,
      subscription: {
        active: adFree.isAdFree,
        startedAt: adFree.subscription?.startedAt ?? null
      },
      now
    });
    state = buildViewerBadgeState({ user, activity, selectedNameColor });
  }

  return <ViewerBadgeContext.Provider value={state}>{children}</ViewerBadgeContext.Provider>;
}

export function useViewerBadgeState() {
  const context = useContext(ViewerBadgeContext);
  if (!context) {
    throw new Error("useViewerBadgeState must be used within ViewerBadgeProvider.");
  }
  return context;
}

/** The viewer's selected name color after any earned top-rank upgrade. */
export function useResolvedProfileNameColor() {
  return useViewerBadgeState().nameColor;
}
