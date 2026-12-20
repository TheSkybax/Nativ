import { buildSession, isValidEmail, normalizeEmail } from "./auth-session";
import { isCommunityOwnerBlocked } from "./community-blocks";
import type { CommunityCard } from "./communities";
import { demoPeople, type DemoPerson } from "./demo-people";
import type { CommunityVisibility } from "./community-rules";
import {
  communityDescriptionMaxLength,
  communityNameMaxLength,
  communityTagMaxLength,
  createUniqueCommunitySlug,
  findExactCommunityMatch,
  maxCommunityTags,
  type CommunityDraft
} from "./community-creation";

// "members" is kept for older saved spaces and now behaves like "open":
// posting always requires joining the community.
export type CommunityPostingPolicy = "open" | "members" | "verified";
export type CommunityViewerRole = "admin" | "moderator" | "member" | "visitor";

export type CommunityRule = {
  id: string;
  text: string;
};

export type CommunityAnnouncement = {
  id: string;
  body: string;
  createdAt: string;
};

export type CommunityInvite = {
  userId: string;
  username: string;
  invitedAt: string;
};

export type CommunityAuditAction =
  | "post-deleted"
  | "member-kicked"
  | "member-banned"
  | "member-unbanned";

export type CommunityAuditEntry = {
  id: string;
  action: CommunityAuditAction;
  actorId: string;
  targetUserId?: string;
  postId?: string;
  postPreview?: string;
  reason?: string;
  createdAt: string;
};

export type ManagedCommunity = CommunityCard & {
  founderId: string;
  createdAt: string;
  rules: CommunityRule[];
  announcements: CommunityAnnouncement[];
  moderatorIds: string[];
  invites: CommunityInvite[];
  postingPolicy: CommunityPostingPolicy;
  bannedUserIds: string[];
  bannedStaffUserIds: string[];
  kickedUserIds: string[];
  kickedUntilByUserId: Record<string, string>;
  auditLog: CommunityAuditEntry[];
};

export type DemoCommunityAdminSeed = {
  founderId: string;
  createdAt: string;
  moderatorIds: string[];
  postingPolicy: CommunityPostingPolicy;
  rules: string[];
  announcements: CommunityAnnouncement[];
};

export const COMMUNITY_STORE_STORAGE_KEY = "nativ-demo-communities";
export const maxCommunityRules = 12;
export const maxCommunityAnnouncements = 40;
export const maxCommunityModerators = 20;
export const maxCommunityRuleLength = 160;
export const maxCommunityAnnouncementLength = 280;
export const maxCommunityModerationReasonLength = 240;
export const maxCommunityPostPreviewLength = 180;
export const maxCommunityAuditEntries = 250;
export const communityKickRejoinCooldownDays = 7;
export const communityKickRejoinCooldownMs =
  communityKickRejoinCooldownDays * 24 * 60 * 60 * 1000;

export const communityAdminCapabilities = [
  "Add rules and remove them",
  "Post and remove announcements",
  "Appoint and remove moderators",
  "Delete any post in the community",
  "Kick and ban members",
  "Invite people to the community",
  "Choose who can find the community"
] as const;

export const communityModeratorCapabilities = [
  "Delete posts by members",
  "Kick members from the community",
  "Ban members from the community"
] as const;

export const communityPostingPolicyOptions: ReadonlyArray<{
  value: CommunityPostingPolicy;
  label: string;
  description: string;
}> = [
  {
    value: "open",
    label: "Members",
    description: "Any joined member can post."
  },
  {
    value: "verified",
    label: "Verified members",
    description: "Only verified members can post."
  }
];

export function getCommunityPostingPolicyLabel(policy: CommunityPostingPolicy) {
  return (
    communityPostingPolicyOptions.find((option) => option.value === policy)?.label ?? "Members"
  );
}

const communityVisibilityLabels: Record<CommunityVisibility, string> = {
  public: "Public",
  restricted: "Verified Only",
  private: "Private"
};

export function getCommunityVisibilityLabel(visibility: CommunityVisibility) {
  return communityVisibilityLabels[visibility];
}

export function getDefaultCommunityPostingPolicy(
  visibility: CommunityVisibility
): CommunityPostingPolicy {
  if (visibility === "public") {
    return "open";
  }

  return visibility === "restricted" ? "verified" : "members";
}

export const starterCommunityRules = [
  "Be kind and assume good intent.",
  "No spam or promotion without context."
] as const;

// The demo spaces need someone who can run them. These rosters also make the
// admin suite usable before the viewer creates a community of their own.
export const demoCommunityAdminSeeds: Record<string, DemoCommunityAdminSeed> = {
  "calm-communities": {
    founderId: "user-1",
    createdAt: "2024-03-04T10:00:00Z",
    moderatorIds: ["user-2", "liker-maya", "liker-theo"],
    postingPolicy: "open",
    rules: [
      "Be kind and specific. Disagree with the idea, not the person.",
      "Ask before sharing someone else's story or photo.",
      "No spam or promotion without context."
    ],
    announcements: [
      {
        id: "comm-1-announcement-1",
        body: "Welcome to Calm Communities. Start with the rules, then tell us one small routine that helps your week.",
        createdAt: "2026-11-02T09:00:00Z"
      }
    ]
  },
  "verified-circle": {
    founderId: "user-3",
    createdAt: "2024-06-18T14:00:00Z",
    moderatorIds: ["user-5", "liker-dani"],
    postingPolicy: "verified",
    rules: [
      "Verified participation is required to post.",
      "Keep personal data private, including screenshots.",
      "Report impersonation to the admin."
    ],
    announcements: []
  },
  "makers-lab": {
    founderId: "user-5",
    createdAt: "2024-02-09T09:30:00Z",
    moderatorIds: ["user-2", "liker-felix", "liker-priya"],
    postingPolicy: "members",
    rules: [
      "Share progress, not just launches.",
      "Credit other people's work and ideas.",
      "Keep critique useful and kind."
    ],
    announcements: [
      {
        id: "comm-3-announcement-1",
        body: "Prototype night is back this Friday. Bring one thing you are still figuring out.",
        createdAt: "2026-11-20T17:00:00Z"
      }
    ]
  }
};

export function createDemoManagedCommunities(
  communities: readonly CommunityCard[],
  seeds: Record<string, DemoCommunityAdminSeed> = demoCommunityAdminSeeds
): ManagedCommunity[] {
  return communities.map((community) => {
    const seed = seeds[community.slug];
    const moderatorIds = [...(seed?.moderatorIds ?? [])];

    return {
      ...community,
      moderatorCount: moderatorIds.length,
      founderId: seed?.founderId ?? "",
      createdAt: seed?.createdAt ?? "2026-01-01T00:00:00Z",
      rules: (seed?.rules ?? []).map((text, index) => ({
        id: `${community.slug}-rule-${index + 1}`,
        text
      })),
      announcements: (seed?.announcements ?? []).map((announcement) => ({ ...announcement })),
      moderatorIds,
      invites: [],
      postingPolicy:
        seed?.postingPolicy ?? getDefaultCommunityPostingPolicy(community.visibility),
      bannedUserIds: [],
      bannedStaffUserIds: [],
      kickedUserIds: [],
      kickedUntilByUserId: {},
      auditLog: []
    };
  });
}

export function buildManagedCommunity(
  draft: CommunityDraft & { visibility: CommunityVisibility },
  options: {
    id: string;
    slug: string;
    founderId: string;
    now?: Date;
  }
): ManagedCommunity {
  return {
    id: options.id,
    slug: options.slug,
    name: draft.name.trim(),
    description: draft.description.trim(),
    visibility: draft.visibility,
    members: 1,
    verifiedOnly: draft.visibility === "restricted",
    moderatorCount: 0,
    tags: [...draft.tags],
    founderId: options.founderId,
    createdAt: (options.now ?? new Date()).toISOString(),
    rules: starterCommunityRules.map((text, index) => ({
      id: `${options.slug}-starter-rule-${index + 1}`,
      text
    })),
    announcements: [],
    moderatorIds: [],
    invites: [],
    postingPolicy: getDefaultCommunityPostingPolicy(draft.visibility),
    bannedUserIds: [],
    bannedStaffUserIds: [],
    kickedUserIds: [],
    kickedUntilByUserId: {},
    auditLog: []
  };
}

/**
 * Posts follow the visibility of their community: public posts are open to
 * everyone, Verified Only posts are for verified accounts, and a private
 * space relies on its membership gate.
 */
export function canReadCommunityPosts(
  community: Pick<ManagedCommunity, "visibility">,
  options: { viewerVerified: boolean; canViewPrivateContent: boolean }
) {
  if (community.visibility === "public") {
    return true;
  }

  if (community.visibility === "restricted") {
    return options.viewerVerified;
  }

  return options.canViewPrivateContent;
}

/** Banned people cannot find a community. Private spaces stay hidden from strangers. */
const noBlocks: ReadonlySet<string> = new Set();

export function isCommunityVisibleInDirectory(
  community: Pick<
    ManagedCommunity,
    "id" | "visibility" | "founderId" | "moderatorIds" | "invites"
  > &
    Partial<Pick<ManagedCommunity, "bannedUserIds">>,
  viewerId: string | null,
  joinedIds: ReadonlySet<string>,
  blocks: ReadonlySet<string> = noBlocks
) {
  if (isCommunityBanned(community, viewerId)) {
    return false;
  }

  // A block between the viewer and the admin hides the community completely.
  if (isCommunityOwnerBlocked(community, viewerId, blocks)) {
    return false;
  }

  if (community.visibility !== "private") {
    return true;
  }

  if (!viewerId) {
    return false;
  }

  return (
    community.founderId === viewerId ||
    community.moderatorIds.includes(viewerId) ||
    community.invites.some((invite) => invite.userId === viewerId) ||
    joinedIds.has(community.id)
  );
}

export function getCommunitiesVisibleToViewer<
  T extends Parameters<typeof isCommunityVisibleInDirectory>[0]
>(
  communities: readonly T[],
  viewerId: string | null,
  joinedIds: ReadonlySet<string>,
  blocks: ReadonlySet<string> = noBlocks
): T[] {
  return communities.filter((community) =>
    isCommunityVisibleInDirectory(community, viewerId, joinedIds, blocks)
  );
}

export function getCommunityViewerRole(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds">,
  viewerId: string | null
): CommunityViewerRole {
  if (!viewerId) {
    return "visitor";
  }

  if (community.founderId === viewerId) {
    return "admin";
  }

  return community.moderatorIds.includes(viewerId) ? "moderator" : "member";
}

export type CommunityTabId =
  | "overview"
  | "rules"
  | "announcements"
  | "settings"
  | "audit";

/**
 * Admin tabs manage the community. Moderators get the combined Settings tab
 * and the audit log. Members and visitors use the main page alone.
 */
export function getCommunityVisibleTabs(role: CommunityViewerRole): CommunityTabId[] {
  if (role === "admin") {
    return ["overview", "rules", "announcements", "settings", "audit"];
  }

  return role === "moderator" ? ["overview", "settings", "audit"] : [];
}

/**
 * The people who run a community: the admin first, then the appointed
 * moderators, with no duplicates.
 */
export function getCommunityLeadershipIds(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds">
): string[] {
  const ids: string[] = [];

  if (community.founderId) {
    ids.push(community.founderId);
  }

  for (const userId of community.moderatorIds) {
    if (userId && !ids.includes(userId)) {
      ids.push(userId);
    }
  }

  return ids;
}

export function applyCommunitySettings(
  community: ManagedCommunity,
  settings: { visibility?: CommunityVisibility; postingPolicy?: CommunityPostingPolicy }
): ManagedCommunity {
  const visibility = settings.visibility ?? community.visibility;

  return {
    ...community,
    visibility,
    // The visibility option is the only place that sets this flag. Keep a
    // legacy public + verified-only space verified when only posting changes.
    verifiedOnly: settings.visibility
      ? settings.visibility === "restricted"
      : community.verifiedOnly,
    postingPolicy:
      settings.postingPolicy ??
      (settings.visibility
        ? getDefaultCommunityPostingPolicy(settings.visibility)
        : community.postingPolicy)
  };
}

export function adjustCommunityMemberCount(
  community: ManagedCommunity,
  delta: number
): ManagedCommunity {
  return {
    ...community,
    members: Math.max(0, community.members + Math.trunc(delta))
  };
}

export function isCommunityBanned(
  community: { bannedUserIds?: readonly string[] },
  viewerId: string | null | undefined
) {
  return Boolean(viewerId && community.bannedUserIds?.includes(viewerId));
}

export function isCommunityRemovedMember(
  community: { bannedUserIds?: readonly string[]; kickedUserIds?: readonly string[] },
  userId: string | null | undefined
) {
  return Boolean(
    userId &&
      (community.bannedUserIds?.includes(userId) || community.kickedUserIds?.includes(userId))
  );
}

type KickCooldownCommunity = Pick<ManagedCommunity, "kickedUserIds"> &
  Partial<Pick<ManagedCommunity, "kickedUntilByUserId">>;

/** Time left before a kicked person can join again. Zero means they can join. */
export function getCommunityKickCooldownRemainingMs(
  community: KickCooldownCommunity,
  userId: string | null | undefined,
  now = Date.now()
): number {
  if (!userId || !community.kickedUserIds?.includes(userId)) {
    return 0;
  }

  const until = community.kickedUntilByUserId?.[userId];
  const untilMs = until ? Date.parse(until) : NaN;
  if (Number.isNaN(untilMs)) {
    return 0;
  }

  return Math.max(0, untilMs - now);
}

export function isCommunityKickCooldownActive(
  community: KickCooldownCommunity,
  userId: string | null | undefined,
  now = Date.now()
) {
  return getCommunityKickCooldownRemainingMs(community, userId, now) > 0;
}

export function formatCommunityKickRemainingTime(remainingMs: number) {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return "0 hours";
  }

  if (remainingMs < 60 * 60 * 1000) {
    return "less than an hour";
  }

  const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
  if (hours < 24) {
    return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  }

  const days = Math.floor(hours / 24);
  const extraHours = hours % 24;
  const dayLabel = `${days} ${days === 1 ? "day" : "days"}`;
  if (extraHours === 0) {
    return dayLabel;
  }

  return `${dayLabel} ${extraHours} ${extraHours === 1 ? "hour" : "hours"}`;
}

export function getCommunityKickNotice(displayName: string, communityName: string) {
  return `${displayName} was kicked from ${communityName}. They can rejoin in ${communityKickRejoinCooldownDays} days.`;
}

function resolveCommunityKickCooldownUntil(now?: string) {
  const kickStartedAt = now ? Date.parse(now) : Date.now();
  const base = Number.isNaN(kickStartedAt) ? Date.now() : kickStartedAt;
  return new Date(base + communityKickRejoinCooldownMs).toISOString();
}

function withoutCommunityKickCooldown(
  cooldowns: Record<string, string>,
  userId: string
) {
  if (!(userId in cooldowns)) {
    return cooldowns;
  }

  const next = { ...cooldowns };
  delete next[userId];
  return next;
}

/** Staff can manage members. Only the admin can manage other staff. */
export function canModerateCommunityMember(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds"> &
    Partial<Pick<ManagedCommunity, "bannedStaffUserIds">>,
  actorId: string | null | undefined,
  targetId: string | null | undefined
): boolean {
  if (!actorId || !targetId || actorId === targetId || targetId === community.founderId) {
    return false;
  }

  if (actorId === community.founderId) {
    return true;
  }

  if (!community.moderatorIds.includes(actorId)) {
    return false;
  }

  if (community.moderatorIds.includes(targetId)) {
    return false;
  }

  // A moderator whom the admin banned loses the role, but stays above a
  // moderator's reach so only the admin can unban them.
  return !community.bannedStaffUserIds?.includes(targetId);
}

function removeCommunityMemberSlot(community: ManagedCommunity) {
  return Math.max(community.founderId ? 1 : 0, community.members - 1);
}

type AuditEntryInput = {
  action: CommunityAuditAction;
  actorId: string;
  targetUserId?: string;
  postId?: string;
  postPreview?: string;
  reason?: string;
  createdAt?: string;
  id?: string;
};

function normalizeAuditLine(value: string | undefined, maxLength: number) {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

function appendCommunityAuditEntry(
  community: ManagedCommunity,
  input: AuditEntryInput
): ManagedCommunity {
  const actorId = input.actorId.trim();
  if (!actorId) {
    return community;
  }

  const entry: CommunityAuditEntry = {
    id:
      input.id?.trim() ||
      `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    action: input.action,
    actorId,
    createdAt: input.createdAt ?? new Date().toISOString()
  };
  const targetUserId = input.targetUserId?.trim();
  const postId = input.postId?.trim();
  const postPreview = normalizeAuditLine(input.postPreview, maxCommunityPostPreviewLength);
  const reason = normalizeAuditLine(input.reason, maxCommunityModerationReasonLength);

  if (targetUserId) entry.targetUserId = targetUserId;
  if (postId) entry.postId = postId;
  if (postPreview) entry.postPreview = postPreview;
  if (reason) entry.reason = reason;

  return {
    ...community,
    auditLog: [entry, ...community.auditLog].slice(0, maxCommunityAuditEntries)
  };
}

export function kickCommunityMember(
  community: ManagedCommunity,
  actorId: string,
  targetId: string,
  options: { reason?: string; now?: string } = {}
): ManagedCommunity {
  if (
    !canModerateCommunityMember(community, actorId, targetId) ||
    community.kickedUserIds.includes(targetId) ||
    community.bannedUserIds.includes(targetId)
  ) {
    return community;
  }

  const kickedAt =
    options.now && !Number.isNaN(Date.parse(options.now))
      ? options.now
      : new Date().toISOString();
  const moderatorIds = community.moderatorIds.filter((id) => id !== targetId);
  const updated: ManagedCommunity = {
    ...community,
    moderatorIds,
    moderatorCount: moderatorIds.length,
    invites: community.invites.filter((invite) => invite.userId !== targetId),
    kickedUserIds: [...community.kickedUserIds, targetId],
    kickedUntilByUserId: {
      ...(community.kickedUntilByUserId ?? {}),
      [targetId]: resolveCommunityKickCooldownUntil(kickedAt)
    },
    bannedStaffUserIds: community.bannedStaffUserIds.filter((id) => id !== targetId),
    members: removeCommunityMemberSlot(community)
  };

  return appendCommunityAuditEntry(updated, {
    action: "member-kicked",
    actorId,
    targetUserId: targetId,
    reason: options.reason,
    createdAt: kickedAt
  });
}

export function banCommunityMember(
  community: ManagedCommunity,
  actorId: string,
  targetId: string,
  options: { reason?: string; now?: string } = {}
): ManagedCommunity {
  if (
    !canModerateCommunityMember(community, actorId, targetId) ||
    community.bannedUserIds.includes(targetId)
  ) {
    return community;
  }

  const wasKicked = community.kickedUserIds.includes(targetId);
  const wasModerator = community.moderatorIds.includes(targetId);
  const moderatorIds = community.moderatorIds.filter((id) => id !== targetId);
  const remainingBannedStaff = community.bannedStaffUserIds.filter((id) => id !== targetId);
  const updated: ManagedCommunity = {
    ...community,
    moderatorIds,
    moderatorCount: moderatorIds.length,
    invites: community.invites.filter((invite) => invite.userId !== targetId),
    kickedUserIds: community.kickedUserIds.filter((id) => id !== targetId),
    kickedUntilByUserId: withoutCommunityKickCooldown(
      community.kickedUntilByUserId ?? {},
      targetId
    ),
    bannedUserIds: [...community.bannedUserIds, targetId],
    bannedStaffUserIds: wasModerator ? [...remainingBannedStaff, targetId] : remainingBannedStaff,
    members: wasKicked ? community.members : removeCommunityMemberSlot(community)
  };

  return appendCommunityAuditEntry(updated, {
    action: "member-banned",
    actorId,
    targetUserId: targetId,
    reason: options.reason,
    createdAt: options.now
  });
}

export function unbanCommunityMember(
  community: ManagedCommunity,
  actorId: string,
  targetId: string,
  options: { now?: string } = {}
): ManagedCommunity {
  if (
    !canModerateCommunityMember(community, actorId, targetId) ||
    !community.bannedUserIds.includes(targetId)
  ) {
    return community;
  }

  const updated: ManagedCommunity = {
    ...community,
    bannedUserIds: community.bannedUserIds.filter((id) => id !== targetId),
    bannedStaffUserIds: community.bannedStaffUserIds.filter((id) => id !== targetId)
  };

  return appendCommunityAuditEntry(updated, {
    action: "member-unbanned",
    actorId,
    targetUserId: targetId,
    createdAt: options.now
  });
}

export type CommunityKickHistoryEntry = CommunityAuditEntry & {
  action: "member-kicked";
  targetUserId: string;
};

/** Kick history uses the saved audit entries. It returns only kicks, newest first. */
export function getCommunityKickHistory(
  community: Pick<ManagedCommunity, "auditLog">
): CommunityKickHistoryEntry[] {
  return community.auditLog
    .filter(
      (entry): entry is CommunityKickHistoryEntry =>
        entry.action === "member-kicked" && Boolean(entry.targetUserId)
    )
    .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));
}

/** Latest ban reason for a person who is still banned, if one was given. */
export function getLatestBanReason(
  community: Pick<ManagedCommunity, "bannedUserIds" | "auditLog">,
  userId: string
): string {
  if (!community.bannedUserIds.includes(userId)) {
    return "";
  }

  return (
    community.auditLog.find(
      (entry) => entry.action === "member-banned" && entry.targetUserId === userId
    )?.reason ?? ""
  );
}

/** Adds a deleted post to the audit log for the community's staff. */
export function recordDeletedCommunityPost(
  community: ManagedCommunity,
  actorId: string,
  post: { id: string; authorId: string; preview: string },
  options: { now?: string } = {}
): ManagedCommunity {
  const postId = post.id.trim();
  const authorId = post.authorId.trim();
  if (!actorId || !postId || !authorId || isCommunityBanned(community, actorId)) {
    return community;
  }

  const allowed =
    actorId === authorId ||
    actorId === community.founderId ||
    (community.moderatorIds.includes(actorId) &&
      authorId !== community.founderId &&
      !community.moderatorIds.includes(authorId));
  if (!allowed) {
    return community;
  }

  const preview = normalizeAuditLine(post.preview, maxCommunityPostPreviewLength) || "Post";
  return appendCommunityAuditEntry(community, {
    action: "post-deleted",
    actorId,
    targetUserId: authorId,
    postId,
    postPreview: preview,
    createdAt: options.now
  });
}

export function clearKickedCommunityMember(
  community: ManagedCommunity,
  userId: string,
  options: { now?: string } = {}
): ManagedCommunity {
  if (!community.kickedUserIds.includes(userId)) {
    return community;
  }

  const nowMs = options.now ? Date.parse(options.now) : Date.now();
  if (isCommunityKickCooldownActive(community, userId, Number.isNaN(nowMs) ? Date.now() : nowMs)) {
    return community;
  }

  return {
    ...community,
    kickedUserIds: community.kickedUserIds.filter((id) => id !== userId),
    kickedUntilByUserId: withoutCommunityKickCooldown(
      community.kickedUntilByUserId ?? {},
      userId
    )
  };
}

const communityUsernamePattern = /^[a-z0-9][a-z0-9_-]{1,28}[a-z0-9]$/;

export function normalizeCommunityUsername(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function isValidCommunityUsername(value: string) {
  return communityUsernamePattern.test(normalizeCommunityUsername(value));
}

/** Finds the existing account that uses a username, ignoring case and a leading @. */
export function resolveCommunityInviteUser(value: string): DemoPerson | null {
  const username = normalizeCommunityUsername(value);
  if (!communityUsernamePattern.test(username)) {
    return null;
  }

  return (
    demoPeople.find((entry) => entry.username.toLowerCase() === username) ?? null
  );
}

export function getCommunityInviteError(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds" | "invites"> &
    Partial<Pick<ManagedCommunity, "bannedUserIds">>,
  username: string
) {
  const normalizedUsername = normalizeCommunityUsername(username);
  if (!normalizedUsername) {
    return "Enter a username.";
  }

  if (!communityUsernamePattern.test(normalizedUsername)) {
    return "Enter a valid username.";
  }

  const user = resolveCommunityInviteUser(normalizedUsername);
  if (!user) {
    return "No account found with that username.";
  }

  if (user.userId === community.founderId || community.moderatorIds.includes(user.userId)) {
    return "This person already helps run the community.";
  }

  if (community.bannedUserIds?.includes(user.userId)) {
    return "This person is banned from the community.";
  }

  const inviteUsername = user.username.toLowerCase();
  if (
    community.invites.some(
      (invite) => invite.userId === user.userId || invite.username === inviteUsername
    )
  ) {
    return "This person already has an invite.";
  }

  return null;
}

export function createCommunityInvite(
  username: string,
  now = new Date()
): CommunityInvite | null {
  const user = resolveCommunityInviteUser(username);
  if (!user) {
    return null;
  }

  return {
    userId: user.userId,
    username: user.username.toLowerCase(),
    invitedAt: now.toISOString()
  };
}

export type CommunityCreationPlan = {
  community: ManagedCommunity;
  created: boolean;
};

/**
 * The single place that decides whether a draft is a duplicate. Callers can
 * still show the similarity prompt first; this only owns the exact rule so a
 * race or a second tab cannot create the same community twice.
 */
export function planCommunityCreation(
  draft: CommunityDraft & { visibility: CommunityVisibility },
  communities: readonly ManagedCommunity[],
  options: { id: string; founderId: string; now?: Date }
): CommunityCreationPlan {
  const exactMatch = findExactCommunityMatch(draft.name, communities);
  if (exactMatch) {
    const existing = communities.find((community) => community.slug === exactMatch.slug);
    if (existing) {
      return { community: existing, created: false };
    }
  }

  return {
    community: buildManagedCommunity(draft, {
      id: options.id,
      founderId: options.founderId,
      slug: createUniqueCommunitySlug(draft.name, communities),
      now: options.now
    }),
    created: true
  };
}

type StoreSnapshot = {
  version: 1;
  communities: ManagedCommunity[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function readTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  return Number.isNaN(Date.parse(value)) ? null : value;
}

function readCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

function parseRules(value: unknown): CommunityRule[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const rules: CommunityRule[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }

    const id = readText(entry.id, 120);
    const text = readText(entry.text, maxCommunityRuleLength);
    if (!id || !text || seen.has(id)) {
      continue;
    }

    seen.add(id);
    rules.push({ id, text });

    if (rules.length >= maxCommunityRules) {
      break;
    }
  }

  return rules;
}

function parseAnnouncements(value: unknown): CommunityAnnouncement[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const announcements: CommunityAnnouncement[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }

    const id = readText(entry.id, 120);
    const body = readText(entry.body, maxCommunityAnnouncementLength);
    const createdAt = readTimestamp(entry.createdAt);
    if (!id || !body || !createdAt || seen.has(id)) {
      continue;
    }

    seen.add(id);
    announcements.push({ id, body, createdAt });

    if (announcements.length >= maxCommunityAnnouncements) {
      break;
    }
  }

  return announcements;
}

function parseTags(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  const tags: string[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    const tag = readText(entry, communityTagMaxLength).toLowerCase();
    if (!tag || seen.has(tag)) {
      continue;
    }

    seen.add(tag);
    tags.push(tag);

    if (tags.length >= maxCommunityTags) {
      break;
    }
  }

  return tags;
}

function parseModeratorIds(value: unknown, founderId: string) {
  if (!Array.isArray(value)) {
    return [];
  }

  const moderatorIds: string[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    const userId = readText(entry, 120);
    if (!userId || userId === founderId || seen.has(userId)) {
      continue;
    }

    seen.add(userId);
    moderatorIds.push(userId);

    if (moderatorIds.length >= maxCommunityModerators) {
      break;
    }
  }

  return moderatorIds;
}

function parseKickedUntilByUserId(value: unknown, kickedUserIds: readonly string[]) {
  const result: Record<string, string> = {};
  if (!isRecord(value)) {
    return result;
  }

  const allowed = new Set(kickedUserIds);
  for (const [userId, rawUntil] of Object.entries(value)) {
    if (
      userId === "__proto__" ||
      userId === "constructor" ||
      userId === "prototype"
    ) {
      continue;
    }

    const id = readText(userId, 120);
    const until = readTimestamp(rawUntil);
    if (!id || id !== userId || !allowed.has(id) || !until) {
      continue;
    }

    result[id] = until;
  }

  return result;
}

function parseModerationUserIds(value: unknown, excluded: ReadonlySet<string>) {
  if (!Array.isArray(value)) {
    return [];
  }

  const userIds: string[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    const userId = readText(entry, 120);
    if (!userId || excluded.has(userId) || seen.has(userId)) {
      continue;
    }

    seen.add(userId);
    userIds.push(userId);

    if (userIds.length >= 500) {
      break;
    }
  }

  return userIds;
}

function readInviteUsername(entry: Record<string, unknown>) {
  const username = readText(entry.username, 40);
  if (username) {
    return username;
  }

  // Older saved invites used an email address. Turn the account already
  // derived from that email into its username so existing invites keep working.
  const email = normalizeEmail(readText(entry.email, 254));
  if (!isValidEmail(email)) {
    return "";
  }

  return buildSession(email).username;
}

function parseInvites(
  value: unknown,
  founderId: string,
  moderatorIds: readonly string[]
): CommunityInvite[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const excluded = new Set([founderId, ...moderatorIds]);
  const invites: CommunityInvite[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }

    const username = readInviteUsername(entry);
    const invitedAt = readTimestamp(entry.invitedAt);
    if (!username || !invitedAt) {
      continue;
    }

    const user = resolveCommunityInviteUser(username);
    if (!user || excluded.has(user.userId) || seen.has(user.userId)) {
      continue;
    }

    seen.add(user.userId);
    invites.push({
      userId: user.userId,
      username: user.username.toLowerCase(),
      invitedAt
    });
  }

  return invites;
}

const communityAuditActions: ReadonlySet<string> = new Set([
  "post-deleted",
  "member-kicked",
  "member-banned",
  "member-unbanned"
]);

function parseAuditLog(value: unknown): CommunityAuditEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const entries: CommunityAuditEntry[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (!isRecord(item) || typeof item.action !== "string") {
      continue;
    }

    const action = item.action;
    const id = readText(item.id, 120);
    const actorId = readText(item.actorId, 120);
    const createdAt = readTimestamp(item.createdAt);
    if (
      !communityAuditActions.has(action) ||
      !id ||
      seen.has(id) ||
      !actorId ||
      !createdAt
    ) {
      continue;
    }

    seen.add(id);
    const entry: CommunityAuditEntry = {
      id,
      action: action as CommunityAuditAction,
      actorId,
      createdAt
    };
    const targetUserId = readText(item.targetUserId, 120);
    const postId = readText(item.postId, 120);
    const postPreview = readText(item.postPreview, maxCommunityPostPreviewLength);
    const reason = readText(item.reason, maxCommunityModerationReasonLength);

    if (targetUserId) entry.targetUserId = targetUserId;
    if (postId) entry.postId = postId;
    if (postPreview) entry.postPreview = postPreview;
    if (reason) entry.reason = reason;
    entries.push(entry);

    if (entries.length >= maxCommunityAuditEntries) {
      break;
    }
  }

  return entries;
}

function parseManagedCommunity(value: unknown, now: number): ManagedCommunity | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = readText(value.id, 120);
  const slug = readText(value.slug, 64);
  const name = readText(value.name, communityNameMaxLength);
  const description = readText(value.description, communityDescriptionMaxLength);
  const visibility = value.visibility;

  if (
    !id ||
    !slug ||
    !name ||
    !description ||
    (visibility !== "public" && visibility !== "private" && visibility !== "restricted")
  ) {
    return null;
  }

  const founderId = readText(value.founderId, 120);
  const createdAt = readTimestamp(value.createdAt);
  if (!createdAt) {
    return null;
  }

  const moderatorIds = parseModeratorIds(value.moderatorIds, founderId);
  const staffIds = new Set([founderId, ...moderatorIds]);
  const postingPolicy =
    value.postingPolicy === "members" || value.postingPolicy === "verified"
      ? value.postingPolicy
      : "open";
  const bannedUserIds = parseModerationUserIds(value.bannedUserIds, staffIds);
  const bannedStaffUserIds = parseModerationUserIds(value.bannedStaffUserIds, staffIds).filter(
    (userId) => bannedUserIds.includes(userId)
  );
  const kickedUserIds = parseModerationUserIds(value.kickedUserIds, staffIds);
  const auditLog = parseAuditLog(value.auditLog);
  const kickedUntilByUserId = parseKickedUntilByUserId(
    value.kickedUntilByUserId,
    kickedUserIds
  );
  // Older saved kicks have no cooldown timestamp. Use their latest kick log,
  // so a recent kick still keeps its seven-day block.
  for (const userId of kickedUserIds) {
    if (kickedUntilByUserId[userId]) {
      continue;
    }
    const latestKick = auditLog.find(
      (entry) => entry.action === "member-kicked" && entry.targetUserId === userId
    );
    const kickedAt = latestKick ? Date.parse(latestKick.createdAt) : NaN;
    const base = Number.isNaN(kickedAt) ? now : kickedAt;
    kickedUntilByUserId[userId] = new Date(
      base + communityKickRejoinCooldownMs
    ).toISOString();
  }
  const invites = parseInvites(value.invites, founderId, moderatorIds).filter(
    (invite) => !bannedUserIds.includes(invite.userId)
  );

  return {
    id,
    slug,
    name,
    description,
    visibility,
    members: readCount(value.members),
    verifiedOnly: visibility === "restricted" || value.verifiedOnly === true,
    moderatorCount: moderatorIds.length,
    tags: parseTags(value.tags),
    founderId,
    createdAt,
    rules: parseRules(value.rules),
    announcements: parseAnnouncements(value.announcements),
    moderatorIds,
    invites,
    postingPolicy,
    bannedUserIds,
    bannedStaffUserIds,
    kickedUserIds,
    kickedUntilByUserId,
    auditLog
  };
}

/** Reads saved communities and drops anything malformed, so storage never
 *  crashes the directory or a community page. */
export function parseCommunityStore(
  raw: string | null,
  options: { now?: number } = {}
): ManagedCommunity[] {
  if (!raw) {
    return [];
  }

  const now = options.now ?? Date.now();
  try {
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : isRecord(parsed) && Array.isArray(parsed.communities)
        ? parsed.communities
        : [];

    const communities: ManagedCommunity[] = [];
    const slugs = new Set<string>();

    for (const entry of list) {
      const community = parseManagedCommunity(entry, now);
      if (!community || slugs.has(community.slug)) {
        continue;
      }

      slugs.add(community.slug);
      communities.push(community);

      if (communities.length >= 100) {
        break;
      }
    }

    return communities;
  } catch {
    return [];
  }
}

export function serializeCommunityStore(communities: ManagedCommunity[]) {
  const snapshot: StoreSnapshot = { version: 1, communities };
  return JSON.stringify(snapshot);
}

/** Saved copies override the seeded demo space with the same slug. */
export function mergeCommunitySeeds(
  seeds: readonly ManagedCommunity[],
  stored: readonly ManagedCommunity[]
) {
  const storedBySlug = new Map(stored.map((community) => [community.slug, community]));
  const merged = seeds.map((community) => storedBySlug.get(community.slug) ?? community);
  const seedSlugs = new Set(seeds.map((community) => community.slug));

  for (const community of stored) {
    if (!seedSlugs.has(community.slug)) {
      merged.push(community);
    }
  }

  return merged;
}
