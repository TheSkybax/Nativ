"use client";

import { useEffect, useState } from "react";
import {
  getCommunityKickCooldownRemainingMs,
  type ManagedCommunity
} from "@/lib/community-admin";

/**
 * Returns the remaining kick cooldown and refreshes the component while it is
 * active, so the join lock opens when the cooldown ends even without a reload.
 */
export function useCommunityKickCooldown(
  community: Pick<ManagedCommunity, "kickedUserIds"> &
    Partial<Pick<ManagedCommunity, "kickedUntilByUserId">> | null | undefined,
  userId: string | null | undefined
): number {
  const [, setTick] = useState(0);
  const remainingMs = community
    ? getCommunityKickCooldownRemainingMs(community, userId)
    : 0;

  useEffect(() => {
    if (remainingMs <= 0) {
      return;
    }

    const timer = window.setTimeout(
      () => setTick((tick) => tick + 1),
      Math.min(remainingMs, 60 * 1000)
    );
    return () => window.clearTimeout(timer);
  }, [remainingMs, community?.kickedUntilByUserId, userId]);

  return remainingMs;
}
