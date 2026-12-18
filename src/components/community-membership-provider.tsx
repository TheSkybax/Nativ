"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  COMMUNITY_MEMBERSHIP_STORAGE_KEY,
  getDefaultJoinedCommunityIds,
  parseCommunityMembershipMap,
  serializeCommunityMembershipMap,
  type CommunityMembershipMap
} from "@/lib/community-membership";
import { VERIFIED_DEMO_USER_ID } from "@/lib/auth-session";
import { useAuth } from "./auth-provider";

type CommunityMembershipContextValue = {
  joinedIds: ReadonlySet<string>;
  hasJoined: (userId: string, communityId: string) => boolean;
  getJoinedUserIds: (communityId: string) => string[];
  join: (communityId: string) => void;
  leave: (communityId: string) => void;
  removeMembership: (userId: string, communityId: string) => void;
};

const emptyJoinedIds = new Set<string>();
const CommunityMembershipContext = createContext<CommunityMembershipContextValue | null>(null);

export function CommunityMembershipProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;
  const [storedMemberships, setStoredMemberships] = useState<CommunityMembershipMap>({});

  // Joins belong to the account that made them. Loading the stored map on
  // mount keeps membership across reloads, and the storage listener keeps
  // other tabs of this browser in sync.
  useEffect(() => {
    function loadMemberships() {
      try {
        setStoredMemberships(
          parseCommunityMembershipMap(window.localStorage.getItem(COMMUNITY_MEMBERSHIP_STORAGE_KEY))
        );
      } catch {
        setStoredMemberships({});
      }
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === COMMUNITY_MEMBERSHIP_STORAGE_KEY) {
        loadMemberships();
      }
    }

    loadMemberships();
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const joinedIds = useMemo(() => {
    if (!ownerId) {
      return emptyJoinedIds;
    }

    const stored = storedMemberships[ownerId];
    return stored ? new Set(stored) : getDefaultJoinedCommunityIds(ownerId);
  }, [ownerId, storedMemberships]);

  const updateMembership = useCallback(
    (communityId: string, change: (joined: Set<string>) => void) => {
      if (!ownerId) {
        return;
      }

      setStoredMemberships((current) => {
        const joined = current[ownerId]
          ? new Set(current[ownerId])
          : getDefaultJoinedCommunityIds(ownerId);
        change(joined);

        const next: CommunityMembershipMap = { ...current, [ownerId]: [...joined] };
        try {
          window.localStorage.setItem(
            COMMUNITY_MEMBERSHIP_STORAGE_KEY,
            serializeCommunityMembershipMap(next)
          );
        } catch {
          // Storage can be unavailable in private or locked-down browsing.
        }
        return next;
      });
    },
    [ownerId]
  );

  const hasJoined = useCallback(
    (userId: string, communityId: string) => {
      const stored = storedMemberships[userId];
      const joined = stored ? new Set(stored) : getDefaultJoinedCommunityIds(userId);
      return joined.has(communityId);
    },
    [storedMemberships]
  );

  const getJoinedUserIds = useCallback(
    (communityId: string) => {
      const userIds = new Set([...Object.keys(storedMemberships), VERIFIED_DEMO_USER_ID]);
      return [...userIds].filter((userId) => {
        const stored = storedMemberships[userId];
        return stored
          ? stored.includes(communityId)
          : getDefaultJoinedCommunityIds(userId).has(communityId);
      });
    },
    [storedMemberships]
  );

  // Staff moderation removes a target account from the shared membership map
  // so a kick or ban takes effect the next time that account signs in.
  const removeMembership = useCallback((userId: string, communityId: string) => {
    setStoredMemberships((current) => {
      const joined = current[userId]
        ? new Set(current[userId])
        : getDefaultJoinedCommunityIds(userId);
      if (!joined.has(communityId)) {
        return current;
      }

      joined.delete(communityId);
      const next: CommunityMembershipMap = { ...current, [userId]: [...joined] };
      try {
        window.localStorage.setItem(
          COMMUNITY_MEMBERSHIP_STORAGE_KEY,
          serializeCommunityMembershipMap(next)
        );
      } catch {
        // Storage can be unavailable in private or locked-down browsing.
      }
      return next;
    });
  }, []);

  const join = useCallback(
    (communityId: string) => updateMembership(communityId, (joined) => joined.add(communityId)),
    [updateMembership]
  );

  const leave = useCallback(
    (communityId: string) => updateMembership(communityId, (joined) => joined.delete(communityId)),
    [updateMembership]
  );

  const value = useMemo(
    () => ({ joinedIds, hasJoined, getJoinedUserIds, join, leave, removeMembership }),
    [getJoinedUserIds, hasJoined, join, joinedIds, leave, removeMembership]
  );

  return (
    <CommunityMembershipContext.Provider value={value}>
      {children}
    </CommunityMembershipContext.Provider>
  );
}

export function useCommunityMembership() {
  const context = useContext(CommunityMembershipContext);
  if (!context) {
    throw new Error("useCommunityMembership must be used within CommunityMembershipProvider");
  }
  return context;
}
