import type { VerificationSealVariant } from "@/components/verified-seal";

// The prototype has no account backend: the browser keeps only the signed-in
// email and derives the demo identity from it on every visit.
export const SESSION_STORAGE_KEY = "nativ-demo-session";
export const VERIFIED_DEMO_EMAIL = "skybax14@gmail.com";
export const VERIFIED_DEMO_USER_ID = "user-1";

export type AuthSession = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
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
      verificationType: "founder"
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
