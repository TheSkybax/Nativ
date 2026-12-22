"use client";

import { useSyncExternalStore } from "react";
import {
  parseSiteBanAppeals,
  SITE_BAN_APPEALS_STORAGE_KEY,
  type SiteBanAppeal
} from "@/lib/ban-appeals";
import {
  parseSiteBans,
  parseSiteModeratorIds,
  parseSiteWarnings,
  SITE_BANS_STORAGE_KEY,
  SITE_MODERATION_CHANGED_EVENT,
  SITE_MODERATORS_STORAGE_KEY,
  SITE_WARNINGS_STORAGE_KEY,
  type SiteBan,
  type SiteWarning
} from "@/lib/site-moderation";

export type SiteModerationSnapshot = {
  moderatorIds: readonly string[];
  warnings: readonly SiteWarning[];
  bans: readonly SiteBan[];
  appeals: readonly SiteBanAppeal[];
};

const EMPTY_SITE_MODERATION: SiteModerationSnapshot = {
  moderatorIds: [],
  warnings: [],
  bans: [],
  appeals: []
};

let cachedCombinedRaw: string | null | undefined;
let cachedSnapshot: SiteModerationSnapshot = EMPTY_SITE_MODERATION;

function readRaw(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getModerationSnapshot(): SiteModerationSnapshot {
  if (typeof window === "undefined") {
    return EMPTY_SITE_MODERATION;
  }

  const moderatorsRaw = readRaw(SITE_MODERATORS_STORAGE_KEY);
  const warningsRaw = readRaw(SITE_WARNINGS_STORAGE_KEY);
  const bansRaw = readRaw(SITE_BANS_STORAGE_KEY);
  const appealsRaw = readRaw(SITE_BAN_APPEALS_STORAGE_KEY);
  const combined = `${moderatorsRaw ?? ""}\u0000${warningsRaw ?? ""}\u0000${bansRaw ?? ""}\u0000${appealsRaw ?? ""}`;

  if (combined !== cachedCombinedRaw) {
    cachedCombinedRaw = combined;
    cachedSnapshot = {
      moderatorIds: parseSiteModeratorIds(moderatorsRaw),
      warnings: parseSiteWarnings(warningsRaw),
      bans: parseSiteBans(bansRaw),
      appeals: parseSiteBanAppeals(appealsRaw)
    };
  }
  return cachedSnapshot;
}

function subscribeToModeration(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === SITE_MODERATORS_STORAGE_KEY ||
      event.key === SITE_WARNINGS_STORAGE_KEY ||
      event.key === SITE_BANS_STORAGE_KEY ||
      event.key === SITE_BAN_APPEALS_STORAGE_KEY ||
      event.key === null
    ) {
      onStoreChange();
    }
  };
  const handleLocalChange = () => onStoreChange();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(SITE_MODERATION_CHANGED_EVENT, handleLocalChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(SITE_MODERATION_CHANGED_EVENT, handleLocalChange);
  };
}

/** Reads Site Moderators, warnings, and bans, and updates when they change. */
export function useSiteModeration() {
  return useSyncExternalStore(
    subscribeToModeration,
    getModerationSnapshot,
    () => EMPTY_SITE_MODERATION
  );
}
