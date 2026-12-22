"use client";

import { useSyncExternalStore } from "react";
import {
  ACCOUNT_FIRST_SEEN_STORAGE_KEY,
  CREATED_ACCOUNTS_STORAGE_KEY,
  parseAccountFirstSeenMap,
  parseCreatedAccounts,
  type AccountFirstSeenMap,
  type CreatedAccountMap
} from "@/lib/account-creation";

export type SiteAccountsSnapshot = {
  createdAccounts: CreatedAccountMap;
  firstSeen: AccountFirstSeenMap;
};

const EMPTY_SITE_ACCOUNTS: SiteAccountsSnapshot = {
  createdAccounts: {},
  firstSeen: {}
};

let cachedCombinedRaw: string | null | undefined;
let cachedSnapshot: SiteAccountsSnapshot = EMPTY_SITE_ACCOUNTS;

function readRaw(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getAccountsSnapshot(): SiteAccountsSnapshot {
  if (typeof window === "undefined") {
    return EMPTY_SITE_ACCOUNTS;
  }

  const createdRaw = readRaw(CREATED_ACCOUNTS_STORAGE_KEY);
  const firstSeenRaw = readRaw(ACCOUNT_FIRST_SEEN_STORAGE_KEY);
  const combined = `${createdRaw ?? ""}\u0000${firstSeenRaw ?? ""}`;

  if (combined !== cachedCombinedRaw) {
    cachedCombinedRaw = combined;
    cachedSnapshot = {
      createdAccounts: parseCreatedAccounts(createdRaw),
      firstSeen: parseAccountFirstSeenMap(firstSeenRaw)
    };
  }
  return cachedSnapshot;
}

function subscribeToAccounts(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === CREATED_ACCOUNTS_STORAGE_KEY ||
      event.key === ACCOUNT_FIRST_SEEN_STORAGE_KEY ||
      event.key === null
    ) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

/** Reads accounts created or seen in this browser for moderator searches. */
export function useSiteAccounts() {
  return useSyncExternalStore(
    subscribeToAccounts,
    getAccountsSnapshot,
    () => EMPTY_SITE_ACCOUNTS
  );
}
