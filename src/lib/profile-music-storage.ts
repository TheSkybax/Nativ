import type { MusicMood } from "./personalization";

export const PROFILE_MUSIC_STORAGE_KEY = "nativ-demo-profile-music";

export type ProfileMusicPreferences = Record<string, MusicMood>;

const musicMoods: readonly MusicMood[] = ["ambient", "lofi", "acoustic", "indie", "none"];

export function isMusicMood(value: unknown): value is MusicMood {
  return typeof value === "string" && (musicMoods as readonly string[]).includes(value);
}

export function parseProfileMusicPreferences(raw: string | null): ProfileMusicPreferences {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const preferences: ProfileMusicPreferences = {};
    for (const [profileId, mood] of Object.entries(parsed)) {
      if (profileId && isMusicMood(mood)) {
        preferences[profileId] = mood;
      }
    }
    return preferences;
  } catch {
    return {};
  }
}

export function serializeProfileMusicPreferences(preferences: ProfileMusicPreferences) {
  return JSON.stringify(preferences);
}

export function getProfileMusicPreference(
  preferences: ProfileMusicPreferences,
  profileId: string
): MusicMood | null {
  return preferences[profileId] ?? null;
}

export function readProfileMusicPreference(profileId: string): MusicMood | null {
  if (typeof window === "undefined") {
    return null;
  }

  return getProfileMusicPreference(
    parseProfileMusicPreferences(window.localStorage.getItem(PROFILE_MUSIC_STORAGE_KEY)),
    profileId
  );
}

export function writeProfileMusicPreference(profileId: string, mood: MusicMood) {
  if (typeof window === "undefined") {
    return;
  }

  const current = parseProfileMusicPreferences(
    window.localStorage.getItem(PROFILE_MUSIC_STORAGE_KEY)
  );
  window.localStorage.setItem(
    PROFILE_MUSIC_STORAGE_KEY,
    serializeProfileMusicPreferences({ ...current, [profileId]: mood })
  );
}
