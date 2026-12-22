import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoUsers } from "./demo-data";
import {
  normalizeVerifiedName,
  splitVerifiedName,
  type IdentityVerificationRecord
} from "./identity-verification";
import { getVerificationBadgeTitle } from "./verification";

// The prototype has no account backend: the browser keeps the signed-in email
// and any created account identities, and derives the demo session from them.
export const SESSION_STORAGE_KEY = "nativ-demo-session";
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const VERIFIED_DEMO_EMAIL = "calvin@nativ.app";
export const VERIFIED_PERSON_DEMO_EMAIL = "maya@nativ.app";
export const VERIFIED_CREATOR_DEMO_EMAIL = "studio@nativ.app";
export const VERIFIED_DEMO_USER_ID = "user-1";

export const DEMO_SIGN_IN_ACCOUNTS = [
  {
    email: VERIFIED_DEMO_EMAIL,
    displayName: "Calvin M.",
    role: getVerificationBadgeTitle("founder"),
    verificationType: "founder"
  },
  {
    email: VERIFIED_PERSON_DEMO_EMAIL,
    displayName: "Maya H.",
    role: getVerificationBadgeTitle("standard"),
    verificationType: "standard"
  },
  {
    email: VERIFIED_CREATOR_DEMO_EMAIL,
    displayName: "Studio North",
    role: getVerificationBadgeTitle("creator"),
    verificationType: "creator"
  }
] as const;

export type AuthSession = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
  /** Full last name for a verified person whose public name shows an initial. */
  fullLastName?: string;
  /** When the account was created, used to decide which notifications it gets. */
  createdAt?: string;
};

export type SignInCredentials = {
  email: string;
  password: string;
};

export type SignInErrors = {
  email?: string;
  password?: string;
  form?: string;
};

export type SignInResult =
  | { ok: true; user: AuthSession }
  | { ok: false; errors: SignInErrors };

/** The username and display name chosen when an account is created. */
export type AccountNameProfile = {
  username: string;
  displayName: string;
  createdAt?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_PATTERN = /^[a-z0-9_]+$/;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function normalizeAccountCreatedAt(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return undefined;
  }

  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined;
}

function getDemoAccountCreatedAt(userId: string) {
  return normalizeAccountCreatedAt(
    demoUsers.find((demoUser) => demoUser.id === userId)?.createdAt
  );
}

export function isValidEmail(value: string) {
  const email = normalizeEmail(value);
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

function titleCaseWord(word: string) {
  return word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word;
}

function deriveDisplayName(email: string) {
  const localPart = email.split("@")[0] ?? "";
  const words = localPart.split(/[._+-]+/).filter(Boolean).map(titleCaseWord);
  return words.join(" ") || "Nativ member";
}

function deriveUsername(email: string) {
  const localPart = (email.split("@")[0] ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  return localPart || "member";
}

export function normalizeUsername(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function normalizeDisplayName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function isValidUsername(value: string) {
  const username = normalizeUsername(value);
  return (
    username.length >= USERNAME_MIN_LENGTH &&
    username.length <= USERNAME_MAX_LENGTH &&
    USERNAME_PATTERN.test(username)
  );
}

function deriveAvatar(displayName: string) {
  const words = displayName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return displayName.slice(0, 2).toUpperCase() || "NA";
}

/**
 * Turns an email into the demo identity it should sign in as. The verified
 * accounts keep their seeded identities; every other email gets an unverified
 * account, using the username and display name chosen at creation when present.
 */
export function buildSession(
  email: string,
  createdAccount?: AccountNameProfile | null
): AuthSession {
  const normalizedEmail = normalizeEmail(email);

  if (normalizedEmail === VERIFIED_DEMO_EMAIL) {
    return {
      id: VERIFIED_DEMO_USER_ID,
      email: normalizedEmail,
      username: "calvinm",
      displayName: "Calvin M.",
      avatar: "CM",
      bio: "Photographer, maker, and weekend walker.",
      verified: true,
      verificationType: "founder",
      fullLastName: "Mercer",
      createdAt: getDemoAccountCreatedAt(VERIFIED_DEMO_USER_ID)
    };
  }

  if (normalizedEmail === VERIFIED_PERSON_DEMO_EMAIL) {
    return {
      id: "user-3",
      email: normalizedEmail,
      username: "horizon",
      displayName: "Maya H.",
      avatar: "MH",
      bio: "Community first, always.",
      verified: true,
      verificationType: "standard",
      fullLastName: "Hassan",
      createdAt: getDemoAccountCreatedAt("user-3")
    };
  }

  if (normalizedEmail === VERIFIED_CREATOR_DEMO_EMAIL) {
    return {
      id: "user-5",
      email: normalizedEmail,
      username: "studionorth",
      displayName: "Studio North",
      avatar: "SN",
      bio: "A small studio making useful, beautiful things.",
      verified: true,
      verificationType: "creator",
      createdAt: getDemoAccountCreatedAt("user-5")
    };
  }

  const fallbackUsername = deriveUsername(normalizedEmail);
  const fallbackDisplayName = deriveDisplayName(normalizedEmail);
  const username =
    createdAccount && isValidUsername(createdAccount.username)
      ? normalizeUsername(createdAccount.username)
      : fallbackUsername;
  const displayName = createdAccount
    ? normalizeDisplayName(createdAccount.displayName) || fallbackDisplayName
    : fallbackDisplayName;
  const createdAt = normalizeAccountCreatedAt(createdAccount?.createdAt);

  return {
    id: `demo-${username}`,
    email: normalizedEmail,
    username,
    displayName,
    avatar: deriveAvatar(displayName),
    bio: "New to Nativ.",
    verified: false,
    verificationType: undefined,
    ...(createdAt ? { createdAt } : {})
  };
}

/**
 * Turns an unverified session into a blue Verified person after a third-party
 * identity check. The vendor's verified_name becomes the account's locked name.
 */
export function applyIdentityVerification(
  user: AuthSession,
  record: IdentityVerificationRecord | null | undefined
): AuthSession {
  if (!record || user.verified || record.accountId !== user.id) {
    return user;
  }

  const nameParts = splitVerifiedName(record.verifiedName);
  if (!nameParts) {
    return user;
  }

  const displayName = normalizeVerifiedName(record.verifiedName);
  return {
    ...user,
    displayName,
    avatar: deriveAvatar(displayName),
    verified: true,
    verificationType: "standard",
    fullLastName: nameParts.lastName
  };
}

export function validateCredentials({ email, password }: SignInCredentials) {
  const errors: SignInErrors = {};

  if (!normalizeEmail(email)) {
    errors.email = "Enter your email.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password.trim()) {
    errors.password = "Enter a password.";
  }

  return errors;
}

/**
 * The password is deliberately accepted as typed and never stored. Only the
 * email decides the account and verification state.
 */
export function signInWithCredentials(
  credentials: SignInCredentials,
  createdAccount?: AccountNameProfile | null
): SignInResult {
  const errors = validateCredentials(credentials);

  if (errors.email || errors.password) {
    return { ok: false, errors };
  }

  return { ok: true, user: buildSession(credentials.email, createdAccount) };
}

export function serializeSession(user: AuthSession) {
  return JSON.stringify({ email: user.email });
}

export function readStoredSessionEmail(raw: string | null) {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !("email" in parsed)) {
      return null;
    }

    const email = (parsed as { email?: unknown }).email;
    return typeof email === "string" && isValidEmail(email) ? normalizeEmail(email) : null;
  } catch {
    return null;
  }
}
