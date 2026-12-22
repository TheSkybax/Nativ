"use client";

import { useSyncExternalStore } from "react";
import {
  FOUNDER_GRANTS_CHANGED_EVENT,
  FOUNDER_GRANTS_STORAGE_KEY,
  parseFounderGrantIds
} from "@/lib/founder-admin";

const EMPTY_GRANT_IDS: readonly string[] = [];
let cachedRaw: string | null | undefined;
let cachedIds: readonly string[] = EMPTY_GRANT_IDS;

function getGrantSnapshot(): readonly string[] {
  if (typeof window === "undefined") {
    return EMPTY_GRANT_IDS;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(FOUNDER_GRANTS_STORAGE_KEY);
  } catch {
    raw = null;
  }

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedIds = parseFounderGrantIds(raw);
  }
  return cachedIds;
}

function subscribeToGrants(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === FOUNDER_GRANTS_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  const handleLocalChange = () => onStoreChange();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(FOUNDER_GRANTS_CHANGED_EVENT, handleLocalChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(FOUNDER_GRANTS_CHANGED_EVENT, handleLocalChange);
  };
}

/** Reads Founder badge grants and updates when the founder admin changes them. */
export function useFounderGrantIds() {
  return useSyncExternalStore(
    subscribeToGrants,
    getGrantSnapshot,
    () => EMPTY_GRANT_IDS
  );
}
