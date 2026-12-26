import type { ProfileMusicTrack } from "./profile-music";

export type ProfileMusicTrackSync = "keep" | "replace";

export type ProfileMusicRouteState = {
  floatingOpen: boolean;
  wasOnProfilePage: boolean;
};

/**
 * True only for the main profile page (`/profile`), not the profile posts
 * sub-page. Accepts a path with or without the app's base path.
 */
export function isProfileMusicPage(
  pathname: string | null | undefined,
  basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""
) {
  if (!pathname) {
    return false;
  }

  let path = pathname;
  const normalizedBasePath = basePath.replace(/\/+$/, "");
  if (
    normalizedBasePath &&
    (path === normalizedBasePath || path.startsWith(`${normalizedBasePath}/`))
  ) {
    path = path.slice(normalizedBasePath.length) || "/";
  }

  if (path.length > 1) {
    path = path.replace(/\/+$/, "");
  }

  return path === "/profile";
}

/**
 * A new profile with the same song keeps the current audio state, and a
 * profile with no song leaves the current song alone. A different song
 * replaces it.
 */
export function getProfileMusicTrackSync(
  current: ProfileMusicTrack | null,
  next: ProfileMusicTrack | null
): ProfileMusicTrackSync {
  if (!next || current?.trackId === next.trackId) {
    return "keep";
  }

  return "replace";
}

/**
 * Opening the same song again normally keeps it playing, but a song that
 * failed to load should get a fresh attempt.
 */
export function shouldRetryProfileMusicTrack(
  current: ProfileMusicTrack | null,
  next: ProfileMusicTrack | null,
  failed: boolean
) {
  return Boolean(failed && current && next && current.trackId === next.trackId);
}

/**
 * The floating widget opens when the visitor leaves a profile while the music
 * is playing, and stays as it is on other pages. A profile page decides what
 * to do when its own song loads: a profile with a song takes over, while a
 * profile with no song keeps the widget open for the current song.
 */
export function nextProfileMusicRouteState(
  current: ProfileMusicRouteState,
  next: { onProfilePage: boolean; playing: boolean }
): ProfileMusicRouteState {
  if (next.onProfilePage) {
    return { floatingOpen: current.floatingOpen, wasOnProfilePage: true };
  }

  if (!current.wasOnProfilePage) {
    return { floatingOpen: current.floatingOpen, wasOnProfilePage: false };
  }

  return {
    floatingOpen: current.floatingOpen || next.playing,
    wasOnProfilePage: false
  };
}

/**
 * The floating widget hides on a profile page that has its own song, because
 * that profile's inline player takes over there.
 */
export function shouldShowFloatingMusicPlayer({
  floatingOpen,
  hasTrack,
  onProfilePage,
  profileOwnsTrack
}: {
  floatingOpen: boolean;
  hasTrack: boolean;
  onProfilePage: boolean;
  profileOwnsTrack: boolean;
}) {
  return floatingOpen && hasTrack && !(onProfilePage && profileOwnsTrack);
}
