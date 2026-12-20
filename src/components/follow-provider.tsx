"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import type { ReactNode } from "react";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import {
  createDemoFollowState,
  parseStoredDemoFollowState,
  toggleDemoFollow,
  type DemoFollowState
} from "@/lib/follow-graph";
import { isBlockedPair } from "@/lib/social-rules";

type FollowContextValue = {
  followedUserIds: ReadonlySet<string>;
  isFollowing: (userId: string) => boolean;
  toggleFollow: (userId: string) => void;
};

const FollowContext = createContext<FollowContextValue | null>(null);
const FOLLOW_STORAGE_KEY = "nativ-demo-follows";

function readInitialFollowState(): DemoFollowState {
  if (typeof window === "undefined") {
    return createDemoFollowState(null);
  }

  try {
    return (
      parseStoredDemoFollowState(
        window.sessionStorage.getItem(FOLLOW_STORAGE_KEY)
      ) ?? createDemoFollowState(null)
    );
  } catch {
    return createDemoFollowState(null);
  }
}

function writeStoredFollowState(state: DemoFollowState) {
  if (!state.viewerId) {
    return;
  }

  try {
    window.sessionStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable in private or restricted contexts; the
    // in-memory demo graph still works for the current page session.
  }
}

/**
 * Demo-only follow state, shared by every surface that reads the viewer's
 * follow graph. Seeded demo accounts start from their seeded follows; new
 * email accounts start empty. Changing account or signing out clears the
 * session edits, so the next sign-in starts from the seed again.
 */
export function FollowProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const { blockedPairs } = useBlocks();
  const viewerId = user?.id ?? null;
  // The browser's stored graph is available before the auth effect runs, so a
  // reload does not paint the seed state for a frame before the saved state.
  const [state, setState] = useState<DemoFollowState>(readInitialFollowState);

  useEffect(() => {
    // Wait for the stored session to be read: an initial null user means
    // "not hydrated yet", not "signed out", and must not wipe the graph.
    if (!ready) {
      return;
    }

    if (!viewerId) {
      try {
        window.sessionStorage.removeItem(FOLLOW_STORAGE_KEY);
      } catch {
        // Restricted storage must not prevent the in-memory reset.
      }
      setState(createDemoFollowState(null));
      return;
    }

    let stored: DemoFollowState | null = null;
    try {
      stored = parseStoredDemoFollowState(
        window.sessionStorage.getItem(FOLLOW_STORAGE_KEY)
      );
    } catch {
      stored = null;
    }

    if (stored?.viewerId === viewerId) {
      setState(stored);
      return;
    }

    const seeded = createDemoFollowState(viewerId);
    setState(seeded);
    writeStoredFollowState(seeded);
  }, [ready, viewerId]);

  // Blocking severs the follow on both sides. Drop blocked accounts from the
  // saved follows too, so unblocking later does not bring the follow back.
  useEffect(() => {
    if (!ready || !viewerId || state.viewerId !== viewerId) {
      return;
    }

    if (
      !state.followedUserIds.some((id) =>
        isBlockedPair(viewerId, id, blockedPairs)
      )
    ) {
      return;
    }

    const next = {
      viewerId,
      followedUserIds: state.followedUserIds.filter(
        (id) => !isBlockedPair(viewerId, id, blockedPairs)
      )
    };
    setState(next);
    writeStoredFollowState(next);
  }, [blockedPairs, ready, state, viewerId]);

  // Between an account change and the reset effect, render the new account's
  // seed rather than briefly showing the previous viewer's follows. Blocked
  // accounts never count as followed while the block is active.
  const activeState = useMemo(() => {
    const base =
      state.viewerId === viewerId
        ? state
        : createDemoFollowState(viewerId);
    if (!viewerId) {
      return base;
    }

    const followedUserIds = base.followedUserIds.filter(
      (id) => !isBlockedPair(viewerId, id, blockedPairs)
    );
    return followedUserIds.length === base.followedUserIds.length
      ? base
      : { ...base, followedUserIds };
  }, [blockedPairs, state, viewerId]);
  const followedUserIds = useMemo(
    () => new Set(activeState.followedUserIds),
    [activeState]
  );

  const isFollowing = useCallback(
    (userId: string) => followedUserIds.has(userId),
    [followedUserIds]
  );
  const toggleFollow = useCallback(
    (userId: string) => {
      if (!viewerId || isBlockedPair(viewerId, userId, blockedPairs)) {
        return;
      }

      const next = toggleDemoFollow(activeState, userId);
      if (next === activeState) {
        return;
      }

      setState(next);
      writeStoredFollowState(next);
    },
    [activeState, blockedPairs, viewerId]
  );
  const value = useMemo(
    () => ({
      followedUserIds,
      isFollowing,
      toggleFollow
    }),
    [followedUserIds, isFollowing, toggleFollow]
  );

  return (
    <FollowContext.Provider value={value}>{children}</FollowContext.Provider>
  );
}

export function useFollow() {
  const context = useContext(FollowContext);
  if (!context) {
    throw new Error("useFollow must be used within FollowProvider.");
  }
  return context;
}
