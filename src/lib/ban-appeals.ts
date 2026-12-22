import {
  isValidEmail,
  normalizeEmail,
  VERIFIED_DEMO_USER_ID
} from "./auth-session";
import {
  isValidAdminAccountId,
  type AdminActionResult
} from "./founder-admin";
import {
  getBanForAccount,
  readSiteBans,
  SITE_MODERATION_CHANGED_EVENT,
  type SiteModerationStorage
} from "./site-moderation";

export const SITE_BAN_APPEALS_STORAGE_KEY = "nativ-demo-site-ban-appeals";
const BAN_APPEAL_SIGN_IN_STORAGE_KEY = "nativ-demo-ban-appeal-sign-in";
export const BAN_APPEAL_MESSAGE_MIN_LENGTH = 10;
export const BAN_APPEAL_MESSAGE_MAX_LENGTH = 600;

const APPEAL_ID_PATTERN = /^appeal-[a-z0-9][a-z0-9-]{3,79}$/;
const BAN_ID_PATTERN = /^ban-[a-z0-9][a-z0-9-]{3,79}$/;

export type SiteBanAppeal = {
  id: string;
  targetId: string;
  banId: string;
  email: string;
  message: string;
  createdAt: string;
};

export type BanAppealSessionStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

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

function getBrowserSessionStorage(): BanAppealSessionStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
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

function normalizeTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function normalizeAppealMessage(value: string) {
  return value.trim().replace(/\r\n/g, "\n");
}

function validateAppealMessage(
  value: string
): { message: string } | { error: string } {
  const message = normalizeAppealMessage(value);
  if (!message) {
    return { error: "Enter an appeal message." };
  }
  if (message.length < BAN_APPEAL_MESSAGE_MIN_LENGTH) {
    return {
      error: `Use at least ${BAN_APPEAL_MESSAGE_MIN_LENGTH} characters for your appeal.`
    };
  }
  if (message.length > BAN_APPEAL_MESSAGE_MAX_LENGTH) {
    return {
      error: `Use ${BAN_APPEAL_MESSAGE_MAX_LENGTH} characters or fewer for your appeal.`
    };
  }
  return { message };
}

function parseBanAppeal(value: unknown): SiteBanAppeal | null {
  if (!isPlainObject(value)) {
    return null;
  }

  if (
    typeof value.id !== "string" ||
    !APPEAL_ID_PATTERN.test(value.id) ||
    !isValidAdminAccountId(value.targetId) ||
    value.targetId === VERIFIED_DEMO_USER_ID ||
    typeof value.banId !== "string" ||
    !BAN_ID_PATTERN.test(value.banId) ||
    typeof value.email !== "string" ||
    !isValidEmail(value.email) ||
    typeof value.message !== "string"
  ) {
    return null;
  }

  const message = normalizeAppealMessage(value.message);
  const createdAt = normalizeTimestamp(value.createdAt);
  if (
    message.length < BAN_APPEAL_MESSAGE_MIN_LENGTH ||
    message.length > BAN_APPEAL_MESSAGE_MAX_LENGTH ||
    !createdAt
  ) {
    return null;
  }

  return {
    id: value.id,
    targetId: value.targetId,
    banId: value.banId,
    email: normalizeEmail(value.email),
    message,
    createdAt
  };
}

export function parseSiteBanAppeals(raw: string | null): readonly SiteBanAppeal[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : isPlainObject(parsed) && Array.isArray(parsed.appeals)
        ? (parsed.appeals as unknown[])
        : [];

    const appeals: SiteBanAppeal[] = [];
    const seen = new Set<string>();
    for (const item of list) {
      const appeal = parseBanAppeal(item);
      if (!appeal || seen.has(appeal.id)) {
        continue;
      }
      seen.add(appeal.id);
      appeals.push(appeal);
    }
    return appeals;
  } catch {
    return [];
  }
}

export function readSiteBanAppeals(
  storage: SiteModerationStorage | null = getBrowserStorage()
): readonly SiteBanAppeal[] {
  if (!storage) {
    return [];
  }

  try {
    return parseSiteBanAppeals(storage.getItem(SITE_BAN_APPEALS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function getBanAppealForBan(
  appeals: readonly SiteBanAppeal[],
  banId: string
): SiteBanAppeal | null {
  return appeals.find((appeal) => appeal.banId === banId) ?? null;
}

function createAppealId(nowMs: number) {
  const random = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  return `appeal-${nowMs.toString(36)}-${random}`;
}

export function submitBanAppeal(
  targetId: string,
  emailInput: string,
  messageInput: string,
  storage: SiteModerationStorage | null = getBrowserStorage(),
  now: Date = new Date()
): AdminActionResult<SiteBanAppeal> {
  if (!isValidAdminAccountId(targetId) || targetId === VERIFIED_DEMO_USER_ID) {
    return { ok: false, error: "That account could not be found." };
  }

  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  const validated = validateAppealMessage(messageInput);
  if (!("message" in validated)) {
    return { ok: false, error: validated.error };
  }

  if (!storage) {
    return {
      ok: false,
      error: "This browser could not save your appeal. Try again."
    };
  }

  const ban = getBanForAccount(readSiteBans(storage), targetId);
  if (!ban) {
    return { ok: false, error: "This account is not banned from Nativ." };
  }

  const current = readSiteBanAppeals(storage);
  if (getBanAppealForBan(current, ban.id)) {
    return {
      ok: false,
      error: "You already sent an appeal for this ban."
    };
  }

  const appeal: SiteBanAppeal = {
    id: createAppealId(now.getTime()),
    targetId,
    banId: ban.id,
    email,
    message: validated.message,
    createdAt: now.toISOString()
  };

  try {
    storage.setItem(
      SITE_BAN_APPEALS_STORAGE_KEY,
      JSON.stringify({ appeals: [...current, appeal] })
    );
  } catch {
    return {
      ok: false,
      error: "This browser could not save your appeal. Try again."
    };
  }

  notifySiteModerationChanged();
  return { ok: true, value: appeal };
}

function parseBanAppealSignInDraft(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed) || typeof parsed.email !== "string") {
      return null;
    }
    const email = normalizeEmail(parsed.email);
    return isValidEmail(email) ? email : null;
  } catch {
    return null;
  }
}

/** Remembers the email from a blocked banned sign-in for the appeal page. */
export function rememberBanAppealSignIn(
  emailInput: string,
  storage: BanAppealSessionStorage | null = getBrowserSessionStorage()
) {
  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email) || !storage) {
    return;
  }
  try {
    storage.setItem(
      BAN_APPEAL_SIGN_IN_STORAGE_KEY,
      JSON.stringify({ email })
    );
  } catch {
    // The appeal page still lets the person enter the email by hand.
  }
}

export function readBanAppealSignIn(
  storage: BanAppealSessionStorage | null = getBrowserSessionStorage()
): string | null {
  if (!storage) {
    return null;
  }
  try {
    return parseBanAppealSignInDraft(
      storage.getItem(BAN_APPEAL_SIGN_IN_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function clearBanAppealSignIn(
  storage: BanAppealSessionStorage | null = getBrowserSessionStorage()
) {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(BAN_APPEAL_SIGN_IN_STORAGE_KEY);
  } catch {
    // Nothing else needs to happen if the draft cannot be removed.
  }
}
