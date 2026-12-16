import type { VerificationSealVariant } from "@/components/verified-seal";
import { getVerificationBadgeTitle } from "./verification";

// The prototype has no account backend: the browser keeps only the signed-in
// email and derives the demo identity from it on every visit.
export const SESSION_STORAGE_KEY = "nativ-demo-session";
export const VERIFIED_DEMO_EMAIL = "skybax14@gmail.com";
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
};

export type SignInCredentials = {
  email: string;
  password: string;
};

export type SignInErrors = {
  email?: string;
  password?: string;
};

export type SignInResult =
  | { ok: true; user: AuthSession }
  | { ok: false; errors: SignInErrors };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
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

function deriveAvatar(displayName: string) {
  const words = displayName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return displayName.slice(0, 2).toUpperCase() || "NA";
}

/**
 * Turns an email into the demo identity it should sign in as. The verified
 * account is the founder profile that owns the demo posts; every other email
 * gets a fresh unverified account so both experiences can be tested.
 */
export function buildSession(email: string): AuthSession {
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
      fullLastName: "Mercer"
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
      fullLastName: "Hassan"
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
      verificationType: "creator"
    };
  }

  const displayName = deriveDisplayName(normalizedEmail);
  const username = deriveUsername(normalizedEmail);

  return {
    id: `demo-${username}`,
    email: normalizedEmail,
    username,
    displayName,
    avatar: deriveAvatar(displayName),
    bio: "New to Nativ.",
    verified: false,
    verificationType: undefined
  };
}

/**
 * The password is deliberately accepted as typed and never stored. Only the
 * email decides the account and verification state.
 */
export function signInWithCredentials(
  { email, password }: SignInCredentials
): SignInResult {
  const errors: SignInErrors = {};

  if (!normalizeEmail(email)) {
    errors.email = "Enter your email.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password.trim()) {
    errors.password = "Enter a password.";
  }

  if (errors.email || errors.password) {
    return { ok: false, errors };
  }

  return { ok: true, user: buildSession(email) };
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
