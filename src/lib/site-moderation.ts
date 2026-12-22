import {
  isFounderAdmin,
  isValidAdminAccountId,
  type AdminActionResult
} from "./founder-admin";
import { VERIFIED_DEMO_USER_ID } from "./auth-session";

export const SITE_MODERATORS_STORAGE_KEY = "nativ-demo-site-moderators";
export const SITE_WARNINGS_STORAGE_KEY = "nativ-demo-site-warnings";
export const SITE_BANS_STORAGE_KEY = "nativ-demo-site-bans";
export const SITE_MODERATION_CHANGED_EVENT = "nativ-site-moderation-change";

export const MODERATION_REASON_MIN_LENGTH = 2;
export const MODERATION_REASON_MAX_LENGTH = 240;

export type ModerationActor =
  | {
      id: string;
      email?: string;
      displayName?: string;
      username?: string;
    }
  | null
  | undefined;

export type SiteModerationStorage = Pick<Storage, "getItem" | "setItem">;

export type SiteWarning = {
  id: string;
  targetId: string;
  reason: string;
  issuedById: string;
  issuedByName: string;
  issuedAt: string;
};

export type SiteBan = {
  id: string;
  targetId: string;
  reason: string;
  issuedById: string;
  issuedByName: string;
  issuedAt: string;
};

const MODERATION_ID_PATTERN = /^(warning|ban)-[a-z0-9][a-z0-9-]{3,79}$/;

function getBrowserStorage(): SiteModerationStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function notifySiteModerationChanged() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.dispatchEvent(new Event(SITE_MODERATION_CHANGED_EVENT));
  } catch {
    // Listeners still update on the next read if events are unavailable.
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getListFromRaw(raw: string | null, key: string): unknown[] | null {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (isPlainObject(parsed) && Array.isArray(parsed[key])) {
      return parsed[key] as unknown[];
    }
    return [];
  } catch {
    return null;
  }
}

export function parseSiteModeratorIds(raw: string | null): readonly string[] {
  const list = getListFromRaw(raw, "moderatorIds");
  if (!list) {
    return [];
  }

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (
      isValidAdminAccountId(item) &&
      item !== VERIFIED_DEMO_USER_ID &&
      !seen.has(item)
    ) {
      seen.add(item);
      ids.push(item);
    }
  }
  return ids;
}

export function serializeSiteModeratorIds(moderatorIds: readonly string[]) {
  return JSON.stringify({ moderatorIds: [...moderatorIds] });
}

export function readSiteModeratorIds(
  storage: SiteModerationStorage | null = getBrowserStorage()
): readonly string[] {
  if (!storage) {
    return [];
  }

  try {
    return parseSiteModeratorIds(storage.getItem(SITE_MODERATORS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function isSiteModerator(
  actor: ModerationActor,
  moderatorIds: readonly string[] = readSiteModeratorIds()
): boolean {
  return Boolean(
    actor &&
      actor.id !== VERIFIED_DEMO_USER_ID &&
      moderatorIds.includes(actor.id)
  );
}

export function canAccessModeratorTools(
  actor: ModerationActor,
  moderatorIds: readonly string[] = readSiteModeratorIds()
): boolean {
  return isFounderAdmin(actor) || isSiteModerator(actor, moderatorIds);
}

export function setSiteModeratorRole(
  accountId: string,
  isModerator: boolean,
  actor: ModerationActor,
  storage: SiteModerationStorage | null = getBrowserStorage()
): AdminActionResult<readonly string[]> {
  if (!isFounderAdmin(actor)) {
    return {
      ok: false,
      error: "Only the founder account can assign Site Moderators."
    };
  }

  if (!isValidAdminAccountId(accountId)) {
    return { ok: false, error: "That account could not be found." };
  }

  if (accountId === VERIFIED_DEMO_USER_ID) {
    return {
      ok: false,
      error: "The primary founder account always keeps admin access."
    };
  }

  if (!storage) {
    return {
      ok: false,
      error: "This browser could not save the Site Moderator role. Try again."
    };
  }

  const current = readSiteModeratorIds(storage);
  const alreadyModerator = current.includes(accountId);
  if (alreadyModerator === isModerator) {
    return { ok: true, value: current };
  }

  const next = isModerator
    ? [...current, accountId]
    : current.filter((id) => id !== accountId);

  try {
    storage.setItem(SITE_MODERATORS_STORAGE_KEY, serializeSiteModeratorIds(next));
  } catch {
    return {
      ok: false,
      error: "This browser could not save the Site Moderator role. Try again."
    };
  }

  notifySiteModerationChanged();
  return { ok: true, value: next };
}

function parseModerationRecord(
  value: unknown,
  prefix: "warning" | "ban"
): SiteWarning | SiteBan | null {
  if (!isPlainObject(value)) {
    return null;
  }

  if (
    typeof value.id !== "string" ||
    !MODERATION_ID_PATTERN.test(value.id) ||
    !value.id.startsWith(`${prefix}-`) ||
    !isValidAdminAccountId(value.targetId) ||
    value.targetId === VERIFIED_DEMO_USER_ID ||
    typeof value.reason !== "string" ||
    typeof value.issuedById !== "string" ||
    !isValidAdminAccountId(value.issuedById) ||
    typeof value.issuedByName !== "string"
  ) {
    return null;
  }

  const reason = value.reason.trim();
  const issuedByName = value.issuedByName.trim();
  const issuedAt = normalizeTimestamp(value.issuedAt);
  if (
    !reason ||
    reason.length > MODERATION_REASON_MAX_LENGTH ||
    !issuedByName ||
    issuedByName.length > 80 ||
    !issuedAt
  ) {
    return null;
  }

  return {
    id: value.id,
    targetId: value.targetId,
    reason,
    issuedById: value.issuedById,
    issuedByName,
    issuedAt
  };
}

function parseModerationRecords(raw: string | null, key: "warnings" | "bans") {
  const list = getListFromRaw(raw, key);
  if (!list) {
    return [];
  }

  const records: Array<SiteWarning | SiteBan> = [];
  const seen = new Set<string>();
  const prefix = key === "warnings" ? "warning" : "ban";
  for (const item of list) {
    const record = parseModerationRecord(item, prefix);
    if (!record || seen.has(record.id)) {
      continue;
    }
    seen.add(record.id);
    records.push(record);
  }
  return records;
}

export function parseSiteWarnings(raw: string | null): readonly SiteWarning[] {
  return parseModerationRecords(raw, "warnings");
}

export function parseSiteBans(raw: string | null): readonly SiteBan[] {
  return parseModerationRecords(raw, "bans");
}

export function readSiteWarnings(
  storage: SiteModerationStorage | null = getBrowserStorage()
): readonly SiteWarning[] {
  if (!storage) {
    return [];
  }

  try {
    return parseSiteWarnings(storage.getItem(SITE_WARNINGS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function readSiteBans(
  storage: SiteModerationStorage | null = getBrowserStorage()
): readonly SiteBan[] {
  if (!storage) {
    return [];
  }

  try {
    return parseSiteBans(storage.getItem(SITE_BANS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function getWarningsForAccount(
  warnings: readonly SiteWarning[],
  accountId: string
): readonly SiteWarning[] {
  return warnings.filter((warning) => warning.targetId === accountId);
}

export function getBanForAccount(
  bans: readonly SiteBan[],
  accountId: string
): SiteBan | null {
  return bans.find((ban) => ban.targetId === accountId) ?? null;
}

export function isAccountBanned(
  accountId: string,
  storage: SiteModerationStorage | null = getBrowserStorage()
): boolean {
  return getBanForAccount(readSiteBans(storage), accountId) !== null;
}

/**
 * Explains why an account cannot be warned or banned, or null when the action
 * is allowed. Moderators cannot act on themselves, the primary founder, or
 * other Site Moderators. The founder can act on moderators, but not on self.
 */
export function getModerationTargetError(
  targetId: string,
  actor: ModerationActor,
  moderatorIds: readonly string[] = readSiteModeratorIds()
): string | null {
  if (!canAccessModeratorTools(actor, moderatorIds) || !actor) {
    return "Only Site Moderators and the founder can warn or ban accounts.";
  }
  if (!isValidAdminAccountId(targetId)) {
    return "That account could not be found.";
  }
  if (targetId === actor.id) {
    return "You cannot warn or ban your own account.";
  }
  if (targetId === VERIFIED_DEMO_USER_ID) {
    return "The primary founder account cannot be warned or banned.";
  }
  if (!isFounderAdmin(actor) && moderatorIds.includes(targetId)) {
    return "Site Moderators cannot warn or ban other moderators.";
  }
  return null;
}

export function canModerateAccount(
  targetId: string,
  actor: ModerationActor,
  moderatorIds: readonly string[] = readSiteModeratorIds()
): boolean {
  return getModerationTargetError(targetId, actor, moderatorIds) === null;
}

function validateModerationReason(
  value: string
): { reason: string } | { error: string } {
  const reason = value.trim().replace(/\s+/g, " ");
  if (!reason) {
    return { error: "Enter a reason." };
  }
  if (reason.length < MODERATION_REASON_MIN_LENGTH) {
    return {
      error: `Use at least ${MODERATION_REASON_MIN_LENGTH} characters for the reason.`
    };
  }
  if (reason.length > MODERATION_REASON_MAX_LENGTH) {
    return {
      error: `Use ${MODERATION_REASON_MAX_LENGTH} characters or fewer for the reason.`
    };
  }
  return { reason };
}

function getActorName(actor: NonNullable<ModerationActor>) {
  const displayName = actor.displayName?.trim();
  if (displayName) {
    return displayName;
  }
  const username = actor.username?.trim();
  if (username) {
    return `@${username}`;
  }
  return actor.id;
}

function createModerationId(prefix: "warning" | "ban", nowMs: number) {
  const random = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  return `${prefix}-${nowMs.toString(36)}-${random}`;
}

function getStorageOrError(
  storage: SiteModerationStorage | null,
  subject: "warning" | "ban" | "ban list"
) {
  if (!storage) {
    return {
      ok: false,
      error: `This browser could not save the ${subject}. Try again.`
    } as const;
  }
  return null;
}

export function warnAccount(
  targetId: string,
  reasonInput: string,
  actor: ModerationActor,
  storage: SiteModerationStorage | null = getBrowserStorage(),
  now: Date = new Date()
): AdminActionResult<SiteWarning> {
  const moderatorIds = readSiteModeratorIds(storage);
  const targetError = getModerationTargetError(targetId, actor, moderatorIds);
  if (targetError || !actor) {
    return { ok: false, error: targetError ?? "That account could not be found." };
  }

  const validated = validateModerationReason(reasonInput);
  if (!("reason" in validated)) {
    return { ok: false, error: validated.error };
  }

  const storageError = getStorageOrError(storage, "warning");
  if (storageError || !storage) {
    return storageError ?? { ok: false, error: "This browser could not save the warning. Try again." };
  }

  if (getBanForAccount(readSiteBans(storage), targetId)) {
    return {
      ok: false,
      error: "This account is already banned from Nativ. Remove the ban first."
    };
  }

  const warning: SiteWarning = {
    id: createModerationId("warning", now.getTime()),
    targetId,
    reason: validated.reason,
    issuedById: actor.id,
    issuedByName: getActorName(actor),
    issuedAt: now.toISOString()
  };
  const next = [...readSiteWarnings(storage), warning];

  try {
    storage.setItem(SITE_WARNINGS_STORAGE_KEY, JSON.stringify({ warnings: next }));
  } catch {
    return {
      ok: false,
      error: "This browser could not save the warning. Try again."
    };
  }

  notifySiteModerationChanged();
  return { ok: true, value: warning };
}

export function banAccount(
  targetId: string,
  reasonInput: string,
  actor: ModerationActor,
  storage: SiteModerationStorage | null = getBrowserStorage(),
  now: Date = new Date()
): AdminActionResult<SiteBan> {
  const moderatorIds = readSiteModeratorIds(storage);
  const targetError = getModerationTargetError(targetId, actor, moderatorIds);
  if (targetError || !actor) {
    return { ok: false, error: targetError ?? "That account could not be found." };
  }

  const validated = validateModerationReason(reasonInput);
  if (!("reason" in validated)) {
    return { ok: false, error: validated.error };
  }

  const storageError = getStorageOrError(storage, "ban");
  if (storageError || !storage) {
    return storageError ?? { ok: false, error: "This browser could not save the ban. Try again." };
  }

  if (getBanForAccount(readSiteBans(storage), targetId)) {
    return { ok: false, error: "This account is already banned from Nativ." };
  }

  const ban: SiteBan = {
    id: createModerationId("ban", now.getTime()),
    targetId,
    reason: validated.reason,
    issuedById: actor.id,
    issuedByName: getActorName(actor),
    issuedAt: now.toISOString()
  };
  const next = [...readSiteBans(storage), ban];

  try {
    storage.setItem(SITE_BANS_STORAGE_KEY, JSON.stringify({ bans: next }));
  } catch {
    return {
      ok: false,
      error: "This browser could not save the ban. Try again."
    };
  }

  notifySiteModerationChanged();
  return { ok: true, value: ban };
}

export function unbanAccount(
  targetId: string,
  actor: ModerationActor,
  storage: SiteModerationStorage | null = getBrowserStorage()
): AdminActionResult<readonly SiteBan[]> {
  const moderatorIds = readSiteModeratorIds(storage);
  const targetError = getModerationTargetError(targetId, actor, moderatorIds);
  if (targetError || !actor) {
    return { ok: false, error: targetError ?? "That account could not be found." };
  }

  if (!isFounderAdmin(actor)) {
    return { ok: false, error: "Only the founder account can remove a ban." };
  }

  const storageError = getStorageOrError(storage, "ban list");
  if (storageError || !storage) {
    return storageError ?? { ok: false, error: "This browser could not save the ban list. Try again." };
  }

  const current = readSiteBans(storage);
  if (!getBanForAccount(current, targetId)) {
    return { ok: false, error: "This account is not banned." };
  }

  const next = current.filter((ban) => ban.targetId !== targetId);
  try {
    storage.setItem(SITE_BANS_STORAGE_KEY, JSON.stringify({ bans: next }));
  } catch {
    return {
      ok: false,
      error: "This browser could not save the ban list. Try again."
    };
  }

  notifySiteModerationChanged();
  return { ok: true, value: next };
}
