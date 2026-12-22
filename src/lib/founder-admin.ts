import type { VerificationSealVariant } from "@/components/verified-seal";
import {
  type AccountFirstSeenMap,
  type CreatedAccountMap
} from "./account-creation";
import {
  normalizeEmail,
  normalizeUsername,
  VERIFIED_CREATOR_DEMO_EMAIL,
  VERIFIED_DEMO_EMAIL,
  VERIFIED_DEMO_USER_ID,
  VERIFIED_PERSON_DEMO_EMAIL
} from "./auth-session";
import { demoUsers } from "./demo-data";

export const FOUNDER_GRANTS_STORAGE_KEY = "nativ-demo-founder-grants";
export const FOUNDER_GRANTS_CHANGED_EVENT = "nativ-founder-grants-change";

/**
 * The signed-in account asking to change founder-admin data. Only the primary
 * founder account (Calvin, user-1) passes the checks below. Other accounts
 * keep admin access even if they later receive a Founder badge.
 */
export type AdminActor =
  | {
      id: string;
      email?: string;
    }
  | null
  | undefined;

export type AdminActionResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export type FounderGrantStorage = Pick<Storage, "getItem" | "setItem">;

const ACCOUNT_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const RESERVED_ACCOUNT_IDS = new Set(["__proto__", "constructor", "prototype"]);

const DEMO_LOGIN_EMAILS: Record<string, string> = {
  [VERIFIED_DEMO_USER_ID]: VERIFIED_DEMO_EMAIL,
  "user-3": VERIFIED_PERSON_DEMO_EMAIL,
  "user-5": VERIFIED_CREATOR_DEMO_EMAIL
};

function getBrowserStorage(): FounderGrantStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function notifyFounderGrantsChanged() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.dispatchEvent(new Event(FOUNDER_GRANTS_CHANGED_EVENT));
  } catch {
    // Listeners still update on the next read if events are unavailable.
  }
}

export function isFounderAdmin(actor: AdminActor): boolean {
  return Boolean(
    actor &&
      actor.id === VERIFIED_DEMO_USER_ID &&
      normalizeEmail(actor.email ?? "") === VERIFIED_DEMO_EMAIL
  );
}

export function isValidAdminAccountId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ACCOUNT_ID_PATTERN.test(value) &&
    !RESERVED_ACCOUNT_IDS.has(value)
  );
}

/**
 * Reads the accounts that received a Founder badge from the founder admin.
 * The primary founder account is never stored as a grant, so it cannot be
 * revoked through this list.
 */
export function parseFounderGrantIds(raw: string | null): readonly string[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { grantedAccountIds?: unknown }).grantedAccountIds)
        ? (parsed as { grantedAccountIds: unknown[] }).grantedAccountIds
        : null;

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
  } catch {
    return [];
  }
}

export function serializeFounderGrantIds(grantIds: readonly string[]) {
  return JSON.stringify({ grantedAccountIds: [...grantIds] });
}

export function readFounderGrantIds(
  storage: FounderGrantStorage | null = getBrowserStorage()
): readonly string[] {
  if (!storage) {
    return [];
  }

  try {
    return parseFounderGrantIds(storage.getItem(FOUNDER_GRANTS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function setFounderBadgeGrant(
  accountId: string,
  granted: boolean,
  actor: AdminActor,
  storage: FounderGrantStorage | null = getBrowserStorage()
): AdminActionResult<readonly string[]> {
  if (!isFounderAdmin(actor)) {
    return {
      ok: false,
      error: "Only the founder account can change Founder badges."
    };
  }

  if (!isValidAdminAccountId(accountId)) {
    return { ok: false, error: "That account could not be found." };
  }

  if (accountId === VERIFIED_DEMO_USER_ID) {
    return {
      ok: false,
      error: "The primary founder account always keeps its Founder badge."
    };
  }

  if (!storage) {
    return {
      ok: false,
      error: "This browser could not save the Founder badge. Try again."
    };
  }

  const current = readFounderGrantIds(storage);
  const alreadyGranted = current.includes(accountId);
  if (alreadyGranted === granted) {
    return { ok: true, value: current };
  }

  const next = granted
    ? [...current, accountId]
    : current.filter((id) => id !== accountId);

  try {
    storage.setItem(FOUNDER_GRANTS_STORAGE_KEY, serializeFounderGrantIds(next));
  } catch {
    return {
      ok: false,
      error: "This browser could not save the Founder badge. Try again."
    };
  }

  notifyFounderGrantsChanged();
  return { ok: true, value: next };
}

/**
 * Applies a Founder badge grant to an account-like record. The base record
 * stays unchanged, so removing the grant returns the account to its original
 * verified state.
 */
export function applyFounderGrantToActor<
  T extends { verified?: boolean; verificationType?: VerificationSealVariant }
>(actor: T, accountId: string, grantIds: readonly string[]): T {
  if (!grantIds.includes(accountId)) {
    return actor;
  }

  if (actor.verified && actor.verificationType === "founder") {
    return actor;
  }

  return {
    ...actor,
    verified: true,
    verificationType: "founder"
  };
}

export type AdminAccountSource = "demo" | "created" | "local";

export type AdminAccountRecord = {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatar: string;
  source: AdminAccountSource;
  baseVerified: boolean;
  baseVerificationType?: VerificationSealVariant;
  isPrimaryFounder: boolean;
  founderGranted: boolean;
  hasFounderBadge: boolean;
};

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "NA";
}

function getLocalAccountDisplayName(accountId: string) {
  const raw = accountId.startsWith("demo-")
    ? accountId.slice("demo-".length)
    : accountId;
  return raw ? raw[0].toUpperCase() + raw.slice(1) : "Nativ member";
}

/**
 * The accounts the founder admin can manage: seeded demo accounts, accounts
 * created in this browser, and accounts that signed in with an email only.
 */
export function getAdminAccounts(
  grantIds: readonly string[],
  createdAccounts: CreatedAccountMap = {},
  firstSeen: AccountFirstSeenMap = {}
): AdminAccountRecord[] {
  const records = new Map<string, Omit<AdminAccountRecord, "founderGranted" | "hasFounderBadge">>();

  for (const user of demoUsers) {
    records.set(user.id, {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: DEMO_LOGIN_EMAILS[user.id],
      avatar: user.avatar,
      source: "demo",
      baseVerified: user.verified,
      baseVerificationType:
        "verificationType" in user ? user.verificationType : undefined,
      isPrimaryFounder: user.id === VERIFIED_DEMO_USER_ID
    });
  }

  for (const [email, profile] of Object.entries(createdAccounts)) {
    const username = normalizeUsername(profile.username);
    const id = `demo-${username}`;
    if (!isValidAdminAccountId(id) || records.has(id)) {
      continue;
    }
    records.set(id, {
      id,
      username,
      displayName: profile.displayName,
      email: normalizeEmail(email),
      avatar: getInitials(profile.displayName),
      source: "created",
      baseVerified: false,
      baseVerificationType: undefined,
      isPrimaryFounder: false
    });
  }

  for (const accountId of Object.keys(firstSeen)) {
    if (!isValidAdminAccountId(accountId) || records.has(accountId)) {
      continue;
    }
    const username = accountId.startsWith("demo-")
      ? accountId.slice("demo-".length)
      : accountId;
    const displayName = getLocalAccountDisplayName(accountId);
    records.set(accountId, {
      id: accountId,
      username,
      displayName,
      email: undefined,
      avatar: getInitials(displayName),
      source: "local",
      baseVerified: false,
      baseVerificationType: undefined,
      isPrimaryFounder: false
    });
  }

  return [...records.values()]
    .map((record) => {
      const isPrimaryFounder = record.id === VERIFIED_DEMO_USER_ID;
      const founderGranted = !isPrimaryFounder && grantIds.includes(record.id);
      const baseFounder =
        record.baseVerified && record.baseVerificationType === "founder";
      return {
        ...record,
        founderGranted,
        hasFounderBadge: isPrimaryFounder || founderGranted || baseFounder
      };
    })
    .sort(
      (left, right) =>
        Number(right.isPrimaryFounder) - Number(left.isPrimaryFounder) ||
        left.displayName.localeCompare(right.displayName)
    );
}
