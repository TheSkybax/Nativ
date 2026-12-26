import type { ProfileMusicSelection } from "./profile-music";
import { parseProfileMusicSelection } from "./profile-music";

export const PROFILE_MUSIC_STORAGE_KEY = "nativ-demo-profile-music";
export const PROFILE_MUSIC_PLAYBACK_STORAGE_KEY = "nativ-demo-profile-music-playback";

export type ProfileMusicPreference = ProfileMusicSelection | "none";
export type ProfileMusicPreferences = Record<string, ProfileMusicPreference>;

export type ProfileMusicPlayback = {
  playing: boolean;
  volume: number;
};

export const defaultProfileMusicPlayback: Readonly<ProfileMusicPlayback> = {
  playing: false,
  volume: 1
};

export function parseProfileMusicPreference(value: unknown): ProfileMusicPreference | null {
  if (value === "none") {
    return "none";
  }

  return parseProfileMusicSelection(value);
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
    for (const [profileId, value] of Object.entries(parsed)) {
      if (!profileId) {
        continue;
      }

      const preference = parseProfileMusicPreference(value);
      if (preference) {
        preferences[profileId] = preference;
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
): ProfileMusicPreference | null {
  return preferences[profileId] ?? null;
}

export function readProfileMusicPreference(profileId: string): ProfileMusicPreference | null {
  if (typeof window === "undefined") {
    return null;
  }

  return getProfileMusicPreference(
    parseProfileMusicPreferences(window.localStorage.getItem(PROFILE_MUSIC_STORAGE_KEY)),
    profileId
  );
}

export function writeProfileMusicPreference(
  profileId: string,
  preference: ProfileMusicPreference
) {
  if (typeof window === "undefined") {
    return;
  }

  const parsed = parseProfileMusicPreference(preference);
  if (!parsed) {
    return;
  }

  const current = parseProfileMusicPreferences(
    window.localStorage.getItem(PROFILE_MUSIC_STORAGE_KEY)
  );
  window.localStorage.setItem(
    PROFILE_MUSIC_STORAGE_KEY,
    serializeProfileMusicPreferences({ ...current, [profileId]: parsed })
  );
}

function clampVolume(value: number) {
  return Math.min(1, Math.max(0, value));
}

/** Reads the one play/pause and volume choice shared by every profile. */
export function parseProfileMusicPlayback(raw: string | null): ProfileMusicPlayback {
  if (!raw) {
    return { ...defaultProfileMusicPlayback };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...defaultProfileMusicPlayback };
    }

    const record = parsed as Record<string, unknown>;
    const volume =
      typeof record.volume === "number" && Number.isFinite(record.volume)
        ? clampVolume(record.volume)
        : defaultProfileMusicPlayback.volume;

    return {
      playing: record.playing === true,
      volume
    };
  } catch {
    return { ...defaultProfileMusicPlayback };
  }
}

export function serializeProfileMusicPlayback(playback: ProfileMusicPlayback) {
  return JSON.stringify({
    playing: playback.playing === true,
    volume: clampVolume(playback.volume)
  });
}

export function readProfileMusicPlayback(): ProfileMusicPlayback {
  if (typeof window === "undefined") {
    return { ...defaultProfileMusicPlayback };
  }

  return parseProfileMusicPlayback(
    window.localStorage.getItem(PROFILE_MUSIC_PLAYBACK_STORAGE_KEY)
  );
}

export function writeProfileMusicPlayback(update: Partial<ProfileMusicPlayback>) {
  if (typeof window === "undefined") {
    return;
  }

  const current = readProfileMusicPlayback();
  window.localStorage.setItem(
    PROFILE_MUSIC_PLAYBACK_STORAGE_KEY,
    serializeProfileMusicPlayback({
      playing: update.playing ?? current.playing,
      volume: update.volume ?? current.volume
    })
  );
}
