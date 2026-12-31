import { badgeCatalog, type BadgeSlug } from "./personalization";

export const PROFILE_HIDDEN_BADGES_STORAGE_KEY = "nativ-demo-profile-hidden-badges";

export type ProfileHiddenBadgesMap = Record<string, BadgeSlug[]>;

type HiddenBadgesStorage = Pick<Storage, "getItem" | "setItem">;

const knownBadgeSlugs = new Set<string>(badgeCatalog.map((badge) => badge.slug));
const unsafeProfileIds = new Set(["__proto__", "constructor", "prototype"]);

function isSafeProfileId(profileId: string) {
  return Boolean(profileId) && profileId === profileId.trim() && !unsafeProfileIds.has(profileId);
}

function toBadgeSlugs(value: unknown): BadgeSlug[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const slugs: BadgeSlug[] = [];
  for (const item of value) {
    if (typeof item === "string" && knownBadgeSlugs.has(item) && !slugs.includes(item as BadgeSlug)) {
      slugs.push(item as BadgeSlug);
    }
  }
  return slugs;
}

export function parseProfileHiddenBadges(raw: string | null): ProfileHiddenBadgesMap {
  if (!raw) {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }

  const map: ProfileHiddenBadgesMap = {};
  for (const [profileId, value] of Object.entries(parsed)) {
    if (!isSafeProfileId(profileId)) {
      continue;
    }
    const slugs = toBadgeSlugs(value);
    if (slugs.length > 0) {
      map[profileId] = slugs;
    }
  }
  return map;
}

function getBrowserStorage(): HiddenBadgesStorage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Badge slugs the account chose to hide from its profile. */
export function readProfileHiddenBadges(
  profileId: string,
  storage: HiddenBadgesStorage | null = getBrowserStorage()
): BadgeSlug[] {
  if (!storage || !isSafeProfileId(profileId)) {
    return [];
  }

  try {
    return parseProfileHiddenBadges(storage.getItem(PROFILE_HIDDEN_BADGES_STORAGE_KEY))[profileId] ?? [];
  } catch {
    return [];
  }
}

export function writeProfileHiddenBadges(
  profileId: string,
  hidden: readonly string[],
  storage: HiddenBadgesStorage | null = getBrowserStorage()
): void {
  if (!storage || !isSafeProfileId(profileId)) {
    return;
  }

  try {
    const map = parseProfileHiddenBadges(storage.getItem(PROFILE_HIDDEN_BADGES_STORAGE_KEY));
    const slugs = toBadgeSlugs(hidden);
    if (slugs.length > 0) {
      map[profileId] = slugs;
    } else {
      delete map[profileId];
    }
    storage.setItem(PROFILE_HIDDEN_BADGES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Hidden badge choices stay in memory when browser storage is unavailable.
  }
}
