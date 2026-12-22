import {
  MAX_DISPLAY_NAME_LENGTH,
  normalizeNameText
} from "./account-settings";
import {
  buildSession,
  DEMO_SIGN_IN_ACCOUNTS,
  isValidEmail,
  isValidUsername,
  normalizeAccountCreatedAt,
  normalizeEmail,
  normalizeUsername,
  serializeSession,
  SESSION_STORAGE_KEY,
  validateCredentials,
  type AccountNameProfile,
  type AuthSession,
  type SignInErrors
} from "./auth-session";
import { demoPeople } from "./demo-people";

export const CREATED_ACCOUNTS_STORAGE_KEY = "nativ-demo-created-accounts";
export const ACCOUNT_FIRST_SEEN_STORAGE_KEY = "nativ-demo-account-first-seen";

const FIRST_SEEN_ACCOUNT_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

export type CreatedAccountProfile = AccountNameProfile;
export type CreatedAccountMap = Record<string, CreatedAccountProfile>;
export type AccountFirstSeenMap = Record<string, string>;

export type CreateAccountCredentials = {
  username: string;
  displayName: string;
  email: string;
  password: string;
};

export type CreateAccountErrors = SignInErrors & {
  username?: string;
  displayName?: string;
  form?: string;
};

export type CreateAccountResult =
  | { ok: true; user: AuthSession }
  | { ok: false; errors: CreateAccountErrors };

/** The small part of the Web Storage API used by the account store. */
export type AccountStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const RESERVED_USERNAMES = new Set(
  demoPeople.map((person) => normalizeUsername(person.username))
);

export function isUsernameTaken(
  username: string,
  accounts: CreatedAccountMap = {}
) {
  const normalized = normalizeUsername(username);
  return (
    RESERVED_USERNAMES.has(normalized) ||
    Object.values(accounts).some((account) => account.username === normalized)
  );
}

function isDemoAccountEmail(email: string) {
  return DEMO_SIGN_IN_ACCOUNTS.some((account) => account.email === email);
}

export function createAccountWithCredentials(
  { username, displayName, email, password }: CreateAccountCredentials,
  existingAccounts: CreatedAccountMap = {},
  now: Date = new Date()
): CreateAccountResult {
  const errors: CreateAccountErrors = validateCredentials({ email, password });
  const normalizedUsername = normalizeUsername(username);
  const normalizedDisplayName = normalizeNameText(displayName);
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedUsername) {
    errors.username = "Enter a username.";
  } else if (!isValidUsername(normalizedUsername)) {
    errors.username = "Use 3 to 20 letters, numbers, or underscores.";
  } else if (isUsernameTaken(normalizedUsername, existingAccounts)) {
    errors.username = "That username is already taken.";
  }

  if (!normalizedDisplayName) {
    errors.displayName = "Enter a display name.";
  } else if (normalizedDisplayName.length > MAX_DISPLAY_NAME_LENGTH) {
    errors.displayName = `Use ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`;
  }

  if (!errors.email) {
    if (isDemoAccountEmail(normalizedEmail)) {
      errors.email = "This email belongs to a demo account. Sign in with it instead.";
    } else if (existingAccounts[normalizedEmail]) {
      errors.email = "An account with this email already exists. Sign in instead.";
    }
  }

  if (errors.username || errors.displayName || errors.email || errors.password) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    user: buildSession(normalizedEmail, {
      username: normalizedUsername,
      displayName: normalizedDisplayName,
      createdAt: now.toISOString()
    })
  };
}

function isStoredCreatedAccount(value: unknown): value is CreatedAccountProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  if (typeof record.username !== "string" || typeof record.displayName !== "string") {
    return false;
  }

  const username = normalizeUsername(record.username);
  const displayName = normalizeNameText(record.displayName);
  return (
    isValidUsername(username) &&
    displayName.length > 0 &&
    displayName.length <= MAX_DISPLAY_NAME_LENGTH
  );
}

export function parseCreatedAccounts(raw: string | null): CreatedAccountMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const accounts: CreatedAccountMap = {};
    for (const [email, rawProfile] of Object.entries(parsed)) {
      if (isValidEmail(email) && isStoredCreatedAccount(rawProfile)) {
        const createdAt = normalizeAccountCreatedAt(rawProfile.createdAt);
        accounts[normalizeEmail(email)] = {
          username: normalizeUsername(rawProfile.username),
          displayName: normalizeNameText(rawProfile.displayName),
          ...(createdAt ? { createdAt } : {})
        };
      }
    }
    return accounts;
  } catch {
    return {};
  }
}

export function serializeCreatedAccounts(accounts: CreatedAccountMap) {
  return JSON.stringify(accounts);
}

function getBrowserStorage(): AccountStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readCreatedAccounts(
  storage: AccountStorage | null = getBrowserStorage()
): CreatedAccountMap {
  if (!storage) {
    return {};
  }

  try {
    return parseCreatedAccounts(storage.getItem(CREATED_ACCOUNTS_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function parseAccountFirstSeenMap(raw: string | null): AccountFirstSeenMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: AccountFirstSeenMap = {};
    for (const [accountId, value] of Object.entries(parsed)) {
      const createdAt = normalizeAccountCreatedAt(value);
      if (
        FIRST_SEEN_ACCOUNT_ID_PATTERN.test(accountId) &&
        accountId !== "__proto__" &&
        createdAt
      ) {
        map[accountId] = createdAt;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function readAccountFirstSeenMap(
  storage: AccountStorage | null = getBrowserStorage()
): AccountFirstSeenMap {
  if (!storage) {
    return {};
  }

  try {
    return parseAccountFirstSeenMap(storage.getItem(ACCOUNT_FIRST_SEEN_STORAGE_KEY));
  } catch {
    return {};
  }
}

/**
 * Email-only sign-ins create an account on first use. This stores when that
 * account was first seen, so today's earlier notifications do not reach it.
 */
export function rememberAccountFirstSeen(
  accountId: string,
  seenAt: string = new Date().toISOString(),
  storage: AccountStorage | null = getBrowserStorage()
): string {
  const normalizedSeenAt = normalizeAccountCreatedAt(seenAt) ?? new Date().toISOString();
  if (!FIRST_SEEN_ACCOUNT_ID_PATTERN.test(accountId) || accountId === "__proto__" || !storage) {
    return normalizedSeenAt;
  }

  try {
    const map = parseAccountFirstSeenMap(storage.getItem(ACCOUNT_FIRST_SEEN_STORAGE_KEY));
    const existing = map[accountId];
    if (existing) {
      return existing;
    }
    storage.setItem(
      ACCOUNT_FIRST_SEEN_STORAGE_KEY,
      JSON.stringify({ ...map, [accountId]: normalizedSeenAt })
    );
    return normalizedSeenAt;
  } catch {
    return normalizedSeenAt;
  }
}

/**
 * Saves the new account identity and signs it in as one action. If the second
 * write fails, both keys go back to their previous values.
 */
export function commitCreatedAccount(
  email: string,
  profile: CreatedAccountProfile,
  session: AuthSession,
  storage: AccountStorage | null = getBrowserStorage()
): boolean {
  if (!storage) {
    return false;
  }

  let previousSession: string | null = null;
  let previousAccounts: string | null = null;
  let accountsWritten = false;
  let sessionWritten = false;

  try {
    previousSession = storage.getItem(SESSION_STORAGE_KEY);
    previousAccounts = storage.getItem(CREATED_ACCOUNTS_STORAGE_KEY);
    const accounts = parseCreatedAccounts(previousAccounts);
    const normalizedEmail = normalizeEmail(email);
    const createdAt =
      normalizeAccountCreatedAt(profile.createdAt) ??
      normalizeAccountCreatedAt(session.createdAt) ??
      accounts[normalizedEmail]?.createdAt;
    storage.setItem(
      CREATED_ACCOUNTS_STORAGE_KEY,
      serializeCreatedAccounts({
        ...accounts,
        [normalizedEmail]: {
          username: normalizeUsername(profile.username),
          displayName: normalizeNameText(profile.displayName),
          ...(createdAt ? { createdAt } : {})
        }
      })
    );
    accountsWritten = true;
    storage.setItem(SESSION_STORAGE_KEY, serializeSession(session));
    sessionWritten = true;
    return true;
  } catch {
    if (accountsWritten || sessionWritten) {
      try {
        if (previousAccounts === null) {
          storage.removeItem(CREATED_ACCOUNTS_STORAGE_KEY);
        } else {
          storage.setItem(CREATED_ACCOUNTS_STORAGE_KEY, previousAccounts);
        }
        if (previousSession === null) {
          storage.removeItem(SESSION_STORAGE_KEY);
        } else {
          storage.setItem(SESSION_STORAGE_KEY, previousSession);
        }
      } catch {
        // The browser may block or fill storage; the action still reports failure.
      }
    }
    return false;
  }
}
