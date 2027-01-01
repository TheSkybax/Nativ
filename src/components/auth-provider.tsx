"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  commitCreatedAccount,
  CREATED_ACCOUNTS_STORAGE_KEY,
  createAccountWithCredentials,
  readCreatedAccounts,
  rememberAccountFirstSeen,
  type CreateAccountCredentials,
  type CreateAccountResult
} from "@/lib/account-creation";
import {
  applyIdentityVerification,
  buildSession,
  normalizeEmail,
  readStoredSessionEmail,
  serializeSession,
  SESSION_STORAGE_KEY,
  signInWithCredentials,
  type AuthSession,
  type SignInCredentials,
  type SignInResult
} from "@/lib/auth-session";
import { clearGuestPass } from "@/lib/guest-access";
import {
  applyFounderGrantToActor,
  FOUNDER_GRANTS_CHANGED_EVENT,
  FOUNDER_GRANTS_STORAGE_KEY,
  readFounderGrantIds
} from "@/lib/founder-admin";
import {
  IDENTITY_VERIFICATION_STORAGE_KEY,
  cleanupLegacyIdentityVerificationRecords,
  readIdentityVerificationRecord,
  type IdentityVerificationRecord
} from "@/lib/identity-verification";
import {
  getBanForAccount,
  readSiteBans,
  SITE_BANS_STORAGE_KEY,
  SITE_MODERATION_CHANGED_EVENT
} from "@/lib/site-moderation";

export type BannedAccountSignIn = {
  targetId: string;
  email: string;
  displayName: string;
  username: string;
  banId: string;
  reason: string;
};

export type AuthSignInResult = SignInResult & {
  bannedAccount?: BannedAccountSignIn;
};

type AuthContextValue = {
  user: AuthSession | null;
  verificationRecord: IdentityVerificationRecord | null;
  ready: boolean;
  signIn: (credentials: SignInCredentials) => AuthSignInResult;
  createAccount: (credentials: CreateAccountCredentials) => CreateAccountResult;
  signOut: () => void;
  refreshUser: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

type AuthState = {
  user: AuthSession | null;
  verificationRecord: IdentityVerificationRecord | null;
};

const EMPTY_AUTH_STATE: AuthState = { user: null, verificationRecord: null };

function getBanFormMessage(ban: { reason: string }) {
  return ban.reason
    ? `This account is banned from Nativ: ${ban.reason}`
    : "This account is banned from Nativ.";
}

function resolveAuthForUser(
  user: AuthSession | null,
  founderGrantIds: readonly string[] = readFounderGrantIds()
): AuthState {
  if (!user || getBanForAccount(readSiteBans(), user.id)) {
    return EMPTY_AUTH_STATE;
  }

  const accountUser = user.createdAt
    ? user
    : { ...user, createdAt: rememberAccountFirstSeen(user.id) };
  if (accountUser.verified) {
    return {
      user: applyFounderGrantToActor(accountUser, accountUser.id, founderGrantIds),
      verificationRecord: null
    };
  }

  const verificationRecord = readIdentityVerificationRecord(accountUser.id);
  return {
    user: applyFounderGrantToActor(
      applyIdentityVerification(accountUser, verificationRecord),
      accountUser.id,
      founderGrantIds
    ),
    verificationRecord
  };
}

function buildStoredAuthState(email: string | null): AuthState {
  if (!email) {
    return EMPTY_AUTH_STATE;
  }

  const created = readCreatedAccounts()[normalizeEmail(email)];
  return resolveAuthForUser(buildSession(email, created ?? null));
}

function readAuthStateFromStorage() {
  const email = readStoredSessionEmail(window.localStorage.getItem(SESSION_STORAGE_KEY));
  const state = buildStoredAuthState(email);
  if (email && !state.user) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }
  return state;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(EMPTY_AUTH_STATE);
  const { user, verificationRecord } = auth;
  const [ready, setReady] = useState(false);

  // The static export is prerendered without a session, so the browser is
  // always the source of truth. `ready` separates "signed out" from "not read
  // yet" and keeps signed-in users from seeing the signed-out UI flash.
  useEffect(() => {
    cleanupLegacyIdentityVerificationRecords();
    setAuth(readAuthStateFromStorage());
    setReady(true);
  }, []);

  useEffect(() => {
    function syncSession(event: StorageEvent) {
      if (
        event.key !== SESSION_STORAGE_KEY &&
        event.key !== CREATED_ACCOUNTS_STORAGE_KEY &&
        event.key !== IDENTITY_VERIFICATION_STORAGE_KEY &&
        event.key !== FOUNDER_GRANTS_STORAGE_KEY &&
        event.key !== SITE_BANS_STORAGE_KEY &&
        event.key !== null
      ) {
        return;
      }

      const email = readStoredSessionEmail(
        event.key === SESSION_STORAGE_KEY
          ? event.newValue
          : window.localStorage.getItem(SESSION_STORAGE_KEY)
      );
      const next = buildStoredAuthState(email);
      if (email && !next.user) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
      setAuth(next);
      setReady(true);
    }

    function syncFounderGrants() {
      const email = readStoredSessionEmail(window.localStorage.getItem(SESSION_STORAGE_KEY));
      setAuth(buildStoredAuthState(email));
    }

    function syncModeration() {
      const email = readStoredSessionEmail(window.localStorage.getItem(SESSION_STORAGE_KEY));
      const next = buildStoredAuthState(email);
      if (email && !next.user) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
      setAuth(next);
      setReady(true);
    }

    window.addEventListener("storage", syncSession);
    window.addEventListener(FOUNDER_GRANTS_CHANGED_EVENT, syncFounderGrants);
    window.addEventListener(SITE_MODERATION_CHANGED_EVENT, syncModeration);
    return () => {
      window.removeEventListener("storage", syncSession);
      window.removeEventListener(FOUNDER_GRANTS_CHANGED_EVENT, syncFounderGrants);
      window.removeEventListener(SITE_MODERATION_CHANGED_EVENT, syncModeration);
    };
  }, []);

  const signIn = useCallback((credentials: SignInCredentials): AuthSignInResult => {
    const createdAccount =
      readCreatedAccounts()[normalizeEmail(credentials.email)] ?? null;
    const result = signInWithCredentials(credentials, createdAccount);
    if (!result.ok) {
      return result;
    }

    const ban = getBanForAccount(readSiteBans(), result.user.id);
    if (ban) {
      // Never store a session for a banned account. The login page sends the
      // person to /ban-appeal so they can ask the admins to review the ban.
      return {
        ok: false as const,
        errors: { form: getBanFormMessage(ban) },
        bannedAccount: {
          targetId: result.user.id,
          email: result.user.email,
          displayName: result.user.displayName,
          username: result.user.username,
          banId: ban.id,
          reason: ban.reason
        }
      };
    }

    const next = resolveAuthForUser(result.user);
    const verifiedUser = next.user ?? result.user;
    window.localStorage.setItem(SESSION_STORAGE_KEY, serializeSession(verifiedUser));
    clearGuestPass();
    setAuth(next);
    setReady(true);
    return { ok: true as const, user: verifiedUser };
  }, []);

  const createAccount = useCallback(
    (credentials: CreateAccountCredentials): CreateAccountResult => {
      const result = createAccountWithCredentials(credentials, readCreatedAccounts());
      if (!result.ok) {
        return result;
      }

      const ban = getBanForAccount(readSiteBans(), result.user.id);
      if (ban) {
        return { ok: false, errors: { form: getBanFormMessage(ban) } };
      }

      if (
        !commitCreatedAccount(
          result.user.email,
          {
            username: result.user.username,
            displayName: result.user.displayName,
            createdAt: result.user.createdAt
          },
          result.user
        )
      ) {
        return {
          ok: false,
          errors: { form: "The account could not be saved in this browser. Try again." }
        };
      }

      clearGuestPass();
      const next = resolveAuthForUser(result.user);
      setAuth(next);
      setReady(true);
      return next.user ? { ...result, user: next.user } : result;
    },
    []
  );

  const signOut = useCallback(() => {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    clearGuestPass();
    setAuth(EMPTY_AUTH_STATE);
    setReady(true);
  }, []);

  const refreshUser = useCallback(() => {
    setAuth(readAuthStateFromStorage());
    setReady(true);
  }, []);

  const value = useMemo(
    () => ({ user, verificationRecord, ready, signIn, createAccount, signOut, refreshUser }),
    [createAccount, ready, refreshUser, signIn, signOut, user, verificationRecord]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
