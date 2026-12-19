"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  commitCreatedAccount,
  CREATED_ACCOUNTS_STORAGE_KEY,
  createAccountWithCredentials,
  readCreatedAccounts,
  type CreateAccountCredentials,
  type CreateAccountResult
} from "@/lib/account-creation";
import {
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

type AuthContextValue = {
  user: AuthSession | null;
  ready: boolean;
  signIn: (credentials: SignInCredentials) => SignInResult;
  createAccount: (credentials: CreateAccountCredentials) => CreateAccountResult;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function buildStoredSession(email: string | null) {
  if (!email) {
    return null;
  }

  const created = readCreatedAccounts()[normalizeEmail(email)];
  return buildSession(email, created ?? null);
}

function readSessionFromStorage() {
  const email = readStoredSessionEmail(window.localStorage.getItem(SESSION_STORAGE_KEY));
  return buildStoredSession(email);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);

  // The static export is prerendered without a session, so the browser is
  // always the source of truth. `ready` separates "signed out" from "not read
  // yet" and keeps signed-in users from seeing the signed-out UI flash.
  useEffect(() => {
    setUser(readSessionFromStorage());
    setReady(true);
  }, []);

  useEffect(() => {
    function syncSession(event: StorageEvent) {
      if (
        event.key !== SESSION_STORAGE_KEY &&
        event.key !== CREATED_ACCOUNTS_STORAGE_KEY &&
        event.key !== null
      ) {
        return;
      }

      const email = readStoredSessionEmail(
        event.key === SESSION_STORAGE_KEY
          ? event.newValue
          : window.localStorage.getItem(SESSION_STORAGE_KEY)
      );
      setUser(buildStoredSession(email));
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

    window.localStorage.setItem(SESSION_STORAGE_KEY, serializeSession(result.user));
    setUser(result.user);
    setReady(true);
    return result;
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
            displayName: result.user.displayName
          },
          result.user
        )
      ) {
        return {
          ok: false,
          errors: { form: "The account could not be saved in this browser. Try again." }
        };
      }

      setUser(result.user);
      setReady(true);
      return result;
    },
    []
  );

  const signOut = useCallback(() => {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    setUser(null);
    setReady(true);
  }, []);

  const value = useMemo(
    () => ({ user, ready, signIn, createAccount, signOut }),
    [createAccount, ready, signIn, signOut, user]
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
