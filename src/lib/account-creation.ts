import {
  MAX_DISPLAY_NAME_LENGTH,
  normalizeNameText
} from "./account-settings";
import {
  buildSession,
  DEMO_SIGN_IN_ACCOUNTS,
  isValidEmail,
  isValidUsername,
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

export type CreatedAccountProfile = AccountNameProfile;
export type CreatedAccountMap = Record<string, CreatedAccountProfile>;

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
  existingAccounts: CreatedAccountMap = {}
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
      displayName: normalizedDisplayName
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
    for (const [email, profile] of Object.entries(parsed)) {
      if (isValidEmail(email) && isStoredCreatedAccount(profile)) {
        accounts[normalizeEmail(email)] = {
          username: normalizeUsername(profile.username),
          displayName: normalizeNameText(profile.displayName)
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
    storage.setItem(
      CREATED_ACCOUNTS_STORAGE_KEY,
      serializeCreatedAccounts({
        ...accounts,
        [normalizeEmail(email)]: {
          username: normalizeUsername(profile.username),
          displayName: normalizeNameText(profile.displayName)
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
