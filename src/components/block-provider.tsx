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
import {
  BLOCK_STORAGE_KEY,
  blockUserInMap,
  buildBlockedPairKeys,
  getBlockedIdsForUser,
  parseBlockMap,
  readBlockMap,
  unblockUserInMap,
  writeBlockMap,
  type BlockMap
} from "@/lib/blocks";
import { isBlockedPair } from "@/lib/social-rules";
import { useAuth } from "./auth-provider";

type BlockContextValue = {
  /** People the signed-in viewer blocked, in the order they were blocked. */
  blockedUserIds: readonly string[];
  /** Pair keys for every block that involves the signed-in viewer. */
  blockedPairs: ReadonlySet<string>;
  /** True when either person blocked the other. */
  isBlocked: (userId: string | null | undefined) => boolean;
  /** True when the signed-in viewer blocked this person. */
  hasBlocked: (userId: string | null | undefined) => boolean;
  blockUser: (userId: string) => void;
  unblockUser: (userId: string) => void;
};

const BlockContext = createContext<BlockContextValue | null>(null);
const EMPTY_IDS: readonly string[] = [];
const EMPTY_PAIRS: ReadonlySet<string> = new Set<string>();

/**
 * Block records are browser-wide and per blocker, so signing in as the other
 * account on this browser shows the same block from that side. Every rule
 * treats the pair as mutual.
 */
export function BlockProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  const [map, setMap] = useState<BlockMap>(() => readBlockMap());

  useEffect(() => {
    function syncBlocks(event: StorageEvent) {
      if (event.key !== BLOCK_STORAGE_KEY && event.key !== null) {
        return;
      }
      setMap(event.key === null ? {} : parseBlockMap(event.newValue));
    }

    window.addEventListener("storage", syncBlocks);
    return () => window.removeEventListener("storage", syncBlocks);
  }, []);

  const blockedPairs = useMemo(
    () => (viewerId ? buildBlockedPairKeys(map, viewerId) : EMPTY_PAIRS),
    [map, viewerId]
  );
  const blockedUserIds = useMemo(
    () => (viewerId ? getBlockedIdsForUser(map, viewerId) : EMPTY_IDS),
    [map, viewerId]
  );
  const blockedUserIdSet = useMemo(() => new Set(blockedUserIds), [blockedUserIds]);

  const isBlocked = useCallback(
    (userId: string | null | undefined) =>
      Boolean(viewerId && userId && isBlockedPair(viewerId, userId, blockedPairs)),
    [blockedPairs, viewerId]
  );
  const hasBlocked = useCallback(
    (userId: string | null | undefined) =>
      Boolean(
        viewerId &&
          userId &&
          userId !== viewerId &&
          blockedUserIdSet.has(userId)
      ),
    [blockedUserIdSet, viewerId]
  );

  const blockUser = useCallback(
    (userId: string) => {
      if (!viewerId || !userId || userId === viewerId) {
        return;
      }

      const current = readBlockMap();
      const next = blockUserInMap(current, viewerId, userId);
      if (next === current) {
        return;
      }

      writeBlockMap(next);
      setMap(next);
    },
    [viewerId]
  );

  const unblockUser = useCallback(
    (userId: string) => {
      if (!viewerId || !userId) {
        return;
      }

      const current = readBlockMap();
      const next = unblockUserInMap(current, viewerId, userId);
      if (next === current) {
        return;
      }

      writeBlockMap(next);
      setMap(next);
    },
    [viewerId]
  );

  const value = useMemo<BlockContextValue>(
    () => ({
      blockedUserIds,
      blockedPairs,
      isBlocked,
      hasBlocked,
      blockUser,
      unblockUser
    }),
    [
      blockUser,
      blockedPairs,
      blockedUserIds,
      hasBlocked,
      isBlocked,
      unblockUser
    ]
  );

  return <BlockContext.Provider value={value}>{children}</BlockContext.Provider>;
}

export function useBlocks() {
  const context = useContext(BlockContext);
  if (!context) {
    throw new Error("useBlocks must be used within BlockProvider.");
  }
  return context;
}
