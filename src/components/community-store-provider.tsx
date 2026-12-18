"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { demoCommunities } from "@/lib/communities";
import type { CommunityVisibility } from "@/lib/community-rules";
import {
  COMMUNITY_STORE_STORAGE_KEY,
  adjustCommunityMemberCount,
  applyCommunitySettings,
  banCommunityMember,
  clearKickedCommunityMember,
  createCommunityInvite,
  createDemoManagedCommunities,
  getCommunityInviteError,
  kickCommunityMember,
  maxCommunityAnnouncementLength,
  maxCommunityAnnouncements,
  maxCommunityModerators,
  maxCommunityRuleLength,
  maxCommunityRules,
  mergeCommunitySeeds,
  parseCommunityStore,
  planCommunityCreation,
  recordDeletedCommunityPost,
  serializeCommunityStore,
  unbanCommunityMember,
  type CommunityAnnouncement,
  type CommunityPostingPolicy,
  type ManagedCommunity
} from "@/lib/community-admin";

type CommunityCreateInput = {
  name: string;
  description: string;
  tags: readonly string[];
  visibility: CommunityVisibility;
};

type CommunitySettingsInput = {
  visibility?: CommunityVisibility;
  postingPolicy?: CommunityPostingPolicy;
};

type CommunityStoreContextValue = {
  ready: boolean;
  communities: ManagedCommunity[];
  createCommunity: (draft: CommunityCreateInput, founderId: string) => ManagedCommunity;
  addRule: (slug: string, text: string) => void;
  removeRule: (slug: string, ruleId: string) => void;
  addAnnouncement: (slug: string, body: string) => void;
  removeAnnouncement: (slug: string, announcementId: string) => void;
  addModerator: (slug: string, userId: string) => void;
  removeModerator: (slug: string, userId: string) => void;
  inviteMember: (slug: string, username: string) => void;
  removeInvite: (slug: string, userId: string) => void;
  adjustMemberCount: (slug: string, delta: number) => void;
  kickMember: (slug: string, actorId: string, userId: string, reason?: string) => void;
  banMember: (slug: string, actorId: string, userId: string, reason?: string) => void;
  unbanMember: (slug: string, actorId: string, userId: string) => void;
  reinstateMember: (slug: string, userId: string) => void;
  logDeletedPost: (
    slug: string,
    actorId: string,
    post: { id: string; authorId: string; preview: string }
  ) => void;
  updateSettings: (slug: string, settings: CommunitySettingsInput) => void;
};

const demoManagedCommunities = createDemoManagedCommunities(demoCommunities);
const CommunityStoreContext = createContext<CommunityStoreContextValue | null>(null);

function createId(prefix: string) {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}

function persistCommunities(communities: ManagedCommunity[]) {
  try {
    window.localStorage.setItem(
      COMMUNITY_STORE_STORAGE_KEY,
      serializeCommunityStore(communities)
    );
  } catch {
    // Storage can be unavailable in private or locked-down browsing.
  }

  return communities;
}

export function CommunityStoreProvider({ children }: { children: ReactNode }) {
  const [storedCommunities, setStoredCommunities] = useState<ManagedCommunity[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function loadCommunities() {
      try {
        const raw = window.localStorage.getItem(COMMUNITY_STORE_STORAGE_KEY);
        const parsed = parseCommunityStore(raw);
        setStoredCommunities(parsed);
        // Save migrated data (for example, a cooldown added to an older kick)
        // so its timestamp does not move forward on the next page load.
        if (raw !== null && parsed.length > 0) {
          const serialized = serializeCommunityStore(parsed);
          if (serialized !== raw) {
            window.localStorage.setItem(COMMUNITY_STORE_STORAGE_KEY, serialized);
          }
        }
      } catch {
        setStoredCommunities([]);
      }
      setReady(true);
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === COMMUNITY_STORE_STORAGE_KEY || event.key === null) {
        loadCommunities();
      }
    }

    loadCommunities();
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const communities = useMemo(
    () => mergeCommunitySeeds(demoManagedCommunities, storedCommunities),
    [storedCommunities]
  );

  const updateCommunity = useCallback(
    (slug: string, update: (community: ManagedCommunity) => ManagedCommunity) => {
      setStoredCommunities((current) => {
        const currentCommunities = mergeCommunitySeeds(demoManagedCommunities, current);
        const existing = currentCommunities.find((community) => community.slug === slug);
        if (!existing) {
          return current;
        }

        const nextCommunity = update(existing);
        return persistCommunities([
          ...current.filter((community) => community.slug !== slug),
          nextCommunity
        ]);
      });
    },
    []
  );

  const createCommunity = useCallback((draft: CommunityCreateInput, founderId: string) => {
    // Read the latest saved list instead of render state. This makes the exact
    // name check atomic with the write, so two quick submits or two tabs cannot
    // create the same community twice.
    let latestStored: ManagedCommunity[] = [];
    try {
      latestStored = parseCommunityStore(
        window.localStorage.getItem(COMMUNITY_STORE_STORAGE_KEY)
      );
    } catch {
      latestStored = [];
    }

    const plan = planCommunityCreation(
      draft,
      mergeCommunitySeeds(demoManagedCommunities, latestStored),
      { id: createId("community"), founderId }
    );

    setStoredCommunities(
      plan.created ? persistCommunities([...latestStored, plan.community]) : latestStored
    );
    return plan.community;
  }, []);

  const addRule = useCallback(
    (slug: string, text: string) => {
      const rule = text.trim().slice(0, maxCommunityRuleLength);
      if (!rule) {
        return;
      }

      updateCommunity(slug, (community) => {
        if (
          community.rules.length >= maxCommunityRules ||
          community.rules.some((item) => item.text.toLowerCase() === rule.toLowerCase())
        ) {
          return community;
        }

        return {
          ...community,
          rules: [...community.rules, { id: createId("rule"), text: rule }]
        };
      });
    },
    [updateCommunity]
  );

  const removeRule = useCallback(
    (slug: string, ruleId: string) => {
      updateCommunity(slug, (community) => ({
        ...community,
        rules: community.rules.filter((rule) => rule.id !== ruleId)
      }));
    },
    [updateCommunity]
  );

  const addAnnouncement = useCallback(
    (slug: string, body: string) => {
      const text = body.trim().slice(0, maxCommunityAnnouncementLength);
      if (!text) {
        return;
      }

      updateCommunity(slug, (community) => {
        if (community.announcements.length >= maxCommunityAnnouncements) {
          return community;
        }

        const announcement: CommunityAnnouncement = {
          id: createId("announcement"),
          body: text,
          createdAt: new Date().toISOString()
        };

        return {
          ...community,
          announcements: [announcement, ...community.announcements]
        };
      });
    },
    [updateCommunity]
  );

  const removeAnnouncement = useCallback(
    (slug: string, announcementId: string) => {
      updateCommunity(slug, (community) => ({
        ...community,
        announcements: community.announcements.filter(
          (announcement) => announcement.id !== announcementId
        )
      }));
    },
    [updateCommunity]
  );

  const addModerator = useCallback(
    (slug: string, userId: string) => {
      updateCommunity(slug, (community) => {
        if (
          !userId ||
          userId === community.founderId ||
          community.moderatorIds.includes(userId) ||
          community.moderatorIds.length >= maxCommunityModerators
        ) {
          return community;
        }

        const moderatorIds = [...community.moderatorIds, userId];
        return { ...community, moderatorIds, moderatorCount: moderatorIds.length };
      });
    },
    [updateCommunity]
  );

  const removeModerator = useCallback(
    (slug: string, userId: string) => {
      updateCommunity(slug, (community) => {
        const moderatorIds = community.moderatorIds.filter((id) => id !== userId);
        return { ...community, moderatorIds, moderatorCount: moderatorIds.length };
      });
    },
    [updateCommunity]
  );

  const inviteMember = useCallback(
    (slug: string, username: string) => {
      const invite = createCommunityInvite(username);
      if (!invite) {
        return;
      }

      updateCommunity(slug, (community) => {
        if (getCommunityInviteError(community, invite.username)) {
          return community;
        }

        return { ...community, invites: [...community.invites, invite] };
      });
    },
    [updateCommunity]
  );

  const removeInvite = useCallback(
    (slug: string, userId: string) => {
      updateCommunity(slug, (community) => ({
        ...community,
        invites: community.invites.filter((invite) => invite.userId !== userId)
      }));
    },
    [updateCommunity]
  );

  const adjustMemberCount = useCallback(
    (slug: string, delta: number) => {
      updateCommunity(slug, (community) => adjustCommunityMemberCount(community, delta));
    },
    [updateCommunity]
  );

  const kickMember = useCallback(
    (slug: string, actorId: string, userId: string, reason?: string) => {
      updateCommunity(slug, (community) =>
        kickCommunityMember(community, actorId, userId, { reason })
      );
    },
    [updateCommunity]
  );

  const banMember = useCallback(
    (slug: string, actorId: string, userId: string, reason?: string) => {
      updateCommunity(slug, (community) =>
        banCommunityMember(community, actorId, userId, { reason })
      );
    },
    [updateCommunity]
  );

  const unbanMember = useCallback(
    (slug: string, actorId: string, userId: string) => {
      updateCommunity(slug, (community) => unbanCommunityMember(community, actorId, userId));
    },
    [updateCommunity]
  );

  const reinstateMember = useCallback(
    (slug: string, userId: string) => {
      updateCommunity(slug, (community) => clearKickedCommunityMember(community, userId));
    },
    [updateCommunity]
  );

  const logDeletedPost = useCallback(
    (
      slug: string,
      actorId: string,
      post: { id: string; authorId: string; preview: string }
    ) => {
      updateCommunity(slug, (community) =>
        recordDeletedCommunityPost(community, actorId, post)
      );
    },
    [updateCommunity]
  );

  const updateSettings = useCallback(
    (slug: string, settings: CommunitySettingsInput) => {
      updateCommunity(slug, (community) => applyCommunitySettings(community, settings));
    },
    [updateCommunity]
  );

  const value = useMemo(
    () => ({
      ready,
      communities,
      createCommunity,
      addRule,
      removeRule,
      addAnnouncement,
      removeAnnouncement,
      addModerator,
      removeModerator,
      inviteMember,
      removeInvite,
      adjustMemberCount,
      kickMember,
      banMember,
      unbanMember,
      reinstateMember,
      logDeletedPost,
      updateSettings
    }),
    [
      addAnnouncement,
      addModerator,
      addRule,
      adjustMemberCount,
      banMember,
      communities,
      createCommunity,
      inviteMember,
      kickMember,
      logDeletedPost,
      ready,
      reinstateMember,
      removeAnnouncement,
      removeInvite,
      removeModerator,
      removeRule,
      unbanMember,
      updateSettings
    ]
  );

  return (
    <CommunityStoreContext.Provider value={value}>{children}</CommunityStoreContext.Provider>
  );
}

export function useCommunityStore() {
  const context = useContext(CommunityStoreContext);
  if (!context) {
    throw new Error("useCommunityStore must be used within CommunityStoreProvider");
  }
  return context;
}
