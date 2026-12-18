import {
  getKnownFollowUserIds,
  getSeededFollowingIds
} from "./demo-follow-seeds";

/**
 * The demo follow graph for one signed-in viewer. Every known demo account
 * has seeded follows; new email accounts start empty. Toggles live only for
 * that session, so signing out drops them and the next session starts clean.
 */
export type DemoFollowState = {
  viewerId: string | null;
  followedUserIds: string[];
};

export { getSeededFollowingIds };

export function createDemoFollowState(
  viewerId: string | null | undefined
): DemoFollowState {
  return {
    viewerId: viewerId ?? null,
    followedUserIds: [...getSeededFollowingIds(viewerId)]
  };
}

export function parseStoredDemoFollowState(
  raw: string | null
): DemoFollowState | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !("viewerId" in parsed) ||
      !("followedUserIds" in parsed)
    ) {
      return null;
    }

    const stored = parsed as { viewerId?: unknown; followedUserIds?: unknown };
    if (
      typeof stored.viewerId !== "string" ||
      !Array.isArray(stored.followedUserIds) ||
      !stored.followedUserIds.every((id) => typeof id === "string")
    ) {
      return null;
    }

    return {
      viewerId: stored.viewerId,
      followedUserIds: stored.followedUserIds
    };
  } catch {
    return null;
  }
}

/**
 * Stored follows are only valid for the account that made them. A different
 * viewer (or a signed-out one) gets a fresh seed, which is the reset path.
 */
export function resolveDemoFollowState(
  viewerId: string | null,
  raw: string | null
): DemoFollowState {
  if (!viewerId) {
    return createDemoFollowState(null);
  }

  const stored = parseStoredDemoFollowState(raw);
  return stored?.viewerId === viewerId
    ? stored
    : createDemoFollowState(viewerId);
}

export function toggleDemoFollow(
  state: DemoFollowState,
  targetId: string
): DemoFollowState {
  if (!state.viewerId || !targetId || targetId === state.viewerId) {
    return state;
  }

  const alreadyFollowing = state.followedUserIds.includes(targetId);
  return {
    ...state,
    followedUserIds: alreadyFollowing
      ? state.followedUserIds.filter((id) => id !== targetId)
      : [...state.followedUserIds, targetId]
  };
}

/**
 * Who an account follows right now. The signed-in viewer uses their live
 * follow state; every other account uses its seeded follows.
 */
export function getEffectiveFollowingIds(
  userId: string | null | undefined,
  state: DemoFollowState | null
): readonly string[] {
  if (!userId) {
    return [];
  }

  if (state?.viewerId === userId) {
    return state.followedUserIds;
  }

  return getSeededFollowingIds(userId);
}

/**
 * Every known account that follows the target right now. The viewer's follow
 * is listed first so a follow or unfollow is easy to see in the list.
 */
export function getFollowerIds(
  targetId: string,
  state: DemoFollowState | null
): string[] {
  if (!targetId) {
    return [];
  }

  const followerIds: string[] = [];
  const addFollower = (userId: string) => {
    if (userId !== targetId && !followerIds.includes(userId)) {
      followerIds.push(userId);
    }
  };

  if (state?.viewerId && state.followedUserIds.includes(targetId)) {
    addFollower(state.viewerId);
  }

  for (const userId of getKnownFollowUserIds()) {
    if (userId === state?.viewerId) {
      continue;
    }

    if (getSeededFollowingIds(userId).includes(targetId)) {
      addFollower(userId);
    }
  }

  return followerIds;
}
