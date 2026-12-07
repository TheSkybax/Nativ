import { getFollowedUserIdsForViewer } from "./demo-data";

/**
 * The demo follow graph for one signed-in viewer. Seeded from the fixture
 * graph on sign-in; toggles live only for that session, so signing out drops
 * them and the next session starts clean.
 */
export type DemoFollowState = {
  viewerId: string | null;
  followedUserIds: string[];
};

export function createDemoFollowState(
  viewerId: string | null | undefined
): DemoFollowState {
  return {
    viewerId: viewerId ?? null,
    followedUserIds: [...getFollowedUserIdsForViewer(viewerId)]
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
 * Counts shown in the UI are hand-written demo totals. Only changes made in
 * this session adjust them: a seeded follow is already part of the base total,
 * a new follow adds one, and unfollowing a seeded account removes one.
 */
export function countFollowing(baseCount: number, state: DemoFollowState) {
  const seededCount = getFollowedUserIdsForViewer(state.viewerId).size;
  return Math.max(0, baseCount + state.followedUserIds.length - seededCount);
}

export function countFollowers(
  baseCount: number,
  targetId: string,
  state: DemoFollowState
) {
  const seeded = getFollowedUserIdsForViewer(state.viewerId);
  const wasFollowing = seeded.has(targetId) ? 1 : 0;
  const isFollowing = state.followedUserIds.includes(targetId) ? 1 : 0;
  return Math.max(0, baseCount + isFollowing - wasFollowing);
}
