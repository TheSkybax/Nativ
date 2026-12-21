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
import {
  IDENTITY_VERIFICATION_STORAGE_KEY,
  cleanupLegacyIdentityVerificationRecords,
  readIdentityVerificationRecord,
  type IdentityVerificationRecord
} from "@/lib/identity-verification";

type AuthContextValue = {
  user: AuthSession | null;
  verificationRecord: IdentityVerificationRecord | null;
  ready: boolean;
  signIn: (credentials: SignInCredentials) => SignInResult;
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

function resolveAuthForUser(user: AuthSession | null): AuthState {
  if (!user) {
    return EMPTY_AUTH_STATE;
  }

  const accountUser = user.createdAt
    ? user
    : { ...user, createdAt: rememberAccountFirstSeen(user.id) };
  if (accountUser.verified) {
    return { user: accountUser, verificationRecord: null };
  }

  const verificationRecord = readIdentityVerificationRecord(accountUser.id);
  return {
    user: applyIdentityVerification(accountUser, verificationRecord),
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
  return buildStoredAuthState(email);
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
        event.key !== null
      ) {
        return;
      }

      const email = readStoredSessionEmail(
        event.key === SESSION_STORAGE_KEY
          ? event.newValue
          : window.localStorage.getItem(SESSION_STORAGE_KEY)
      );
      setAuth(buildStoredAuthState(email));
      setReady(true);
    }

    window.addEventListener("storage", syncSession);
    return () => window.removeEventListener("storage", syncSession);
  }, []);

  const signIn = useCallback((credentials: SignInCredentials) => {
    const createdAccount =
      readCreatedAccounts()[normalizeEmail(credentials.email)] ?? null;
    const result = signInWithCredentials(credentials, createdAccount);
    if (!result.ok) {
      return result;
    }

    const next = resolveAuthForUser(result.user);
    const verifiedUser = next.user ?? result.user;
    window.localStorage.setItem(SESSION_STORAGE_KEY, serializeSession(verifiedUser));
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

      const next = resolveAuthForUser(result.user);
      setAuth(next);
      setReady(true);
      return next.user ? { ...result, user: next.user } : result;
    },
    []
  );

  const signOut = useCallback(() => {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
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
