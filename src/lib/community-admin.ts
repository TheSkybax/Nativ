import { buildSession, isValidEmail, normalizeEmail } from "./auth-session";
import type { CommunityCard } from "./communities";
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
  email: string;
  invitedAt: string;
};

export type ManagedCommunity = CommunityCard & {
  founderId: string;
  createdAt: string;
  rules: CommunityRule[];
  announcements: CommunityAnnouncement[];
  moderatorIds: string[];
  invites: CommunityInvite[];
  postingPolicy: CommunityPostingPolicy;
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
export const maxCommunityInvites = 50;
export const maxCommunityRuleLength = 160;
export const maxCommunityAnnouncementLength = 280;

export const communityAdminCapabilities = [
  "Add rules and remove them",
  "Post and remove announcements",
  "Appoint and remove moderators",
  "Invite members to private communities",
  "Choose who can find the community"
] as const;

export const communityVisitorCapabilities = [
  "Add the rules",
  "Post announcements",
  "Appoint moderators",
  "Invite members to private communities",
  "Set who can take part"
] as const;

export const communityPostingPolicyOptions: ReadonlyArray<{
  value: CommunityPostingPolicy;
  label: string;
  description: string;
}> = [
  {
    value: "open",
    label: "Anyone",
    description: "Any signed-in member can post."
  },
  {
    value: "members",
    label: "Members only",
    description: "People must join before they can post."
  },
  {
    value: "verified",
    label: "Verified accounts",
    description: "Only verified accounts can post."
  }
];

export function getCommunityPostingPolicyLabel(policy: CommunityPostingPolicy) {
  return (
    communityPostingPolicyOptions.find((option) => option.value === policy)?.label ?? "Anyone"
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
        seed?.postingPolicy ?? getDefaultCommunityPostingPolicy(community.visibility)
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
    postingPolicy: getDefaultCommunityPostingPolicy(draft.visibility)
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

/** Private communities stay out of the directory except for their own people. */
export function isCommunityVisibleInDirectory(
  community: Pick<
    ManagedCommunity,
    "id" | "visibility" | "founderId" | "moderatorIds" | "invites"
  >,
  viewerId: string | null,
  joinedIds: ReadonlySet<string>
) {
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

export function getCommunityInviteError(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds" | "invites">,
  email: string
) {
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) {
    return "Enter a valid email address.";
  }

  const user = buildSession(normalizedEmail);
  if (user.id === community.founderId || community.moderatorIds.includes(user.id)) {
    return "This person already helps run the community.";
  }

  if (community.invites.some((invite) => invite.userId === user.id)) {
    return "This person already has an invite.";
  }

  if (community.invites.length >= maxCommunityInvites) {
    return `You can invite up to ${maxCommunityInvites} people.`;
  }

  return null;
}

export function createCommunityInvite(
  email: string,
  now = new Date()
): CommunityInvite | null {
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) {
    return null;
  }

  const user = buildSession(normalizedEmail);
  return {
    userId: user.id,
    email: normalizedEmail,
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

    const email = normalizeEmail(readText(entry.email, 254));
    const invitedAt = readTimestamp(entry.invitedAt);
    if (!isValidEmail(email) || !invitedAt) {
      continue;
    }

    const user = buildSession(email);
    if (excluded.has(user.id) || seen.has(user.id)) {
      continue;
    }

    seen.add(user.id);
    invites.push({ userId: user.id, email, invitedAt });

    if (invites.length >= maxCommunityInvites) {
      break;
    }
  }

  return invites;
}

function parseManagedCommunity(value: unknown): ManagedCommunity | null {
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
  const postingPolicy =
    value.postingPolicy === "members" || value.postingPolicy === "verified"
      ? value.postingPolicy
      : "open";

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
    invites: parseInvites(value.invites, founderId, moderatorIds),
    postingPolicy
  };
}

/** Reads saved communities and drops anything malformed, so storage never
 *  crashes the directory or a community page. */
export function parseCommunityStore(raw: string | null): ManagedCommunity[] {
  if (!raw) {
    return [];
  }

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
      const community = parseManagedCommunity(entry);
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
