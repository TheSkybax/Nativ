import { describe, expect, it } from "vitest";
import { toProfileMusicTrack } from "./profile-music";
import {
  getProfileMusicTrackSync,
  isProfileMusicPage,
  nextProfileMusicRouteState,
  shouldRetryProfileMusicTrack,
  shouldShowFloatingMusicPlayer
} from "./profile-music-session";

const ambient = toProfileMusicTrack({
  trackId: "ng9rl",
  title: "lofi type beat",
  artist: "[bsdu]",
  url: "https://audius.co/bsdu/lofi-type-beat-14815",
  license: "CC BY"
})!;
const lofi = toProfileMusicTrack({
  trackId: "LKKdO",
  title: "leaf beach - rain",
  artist: "Lofi",
  url: "https://audius.co/lofi/leaf-beach-rain-2348",
  license: "CC BY"
})!;

describe("profile music page detection", () => {
  it("matches the profile page with or without a base path and trailing slash", () => {
    expect(isProfileMusicPage("/profile")).toBe(true);
    expect(isProfileMusicPage("/profile/")).toBe(true);
    expect(isProfileMusicPage("/Nativ/profile", "/Nativ")).toBe(true);
    expect(isProfileMusicPage("/Nativ/profile/", "/Nativ/")).toBe(true);
  });

  it("does not match other pages, including the profile posts page", () => {
    expect(isProfileMusicPage("/")).toBe(false);
    expect(isProfileMusicPage("/profile/posts")).toBe(false);
    expect(isProfileMusicPage("/Nativ/profile/posts", "/Nativ")).toBe(false);
    expect(isProfileMusicPage("/profiles")).toBe(false);
    expect(isProfileMusicPage("/Nativ/profiles", "/Nativ")).toBe(false);
    expect(isProfileMusicPage("")).toBe(false);
    expect(isProfileMusicPage(null)).toBe(false);
  });
});

describe("profile music track sync", () => {
  it("keeps the current track when the next profile has the same song", () => {
    expect(getProfileMusicTrackSync(ambient, ambient)).toBe("keep");
    expect(getProfileMusicTrackSync(ambient, { ...ambient })).toBe("keep");
  });

  it("replaces the song when the next profile has a different one", () => {
    expect(getProfileMusicTrackSync(ambient, lofi)).toBe("replace");
    expect(getProfileMusicTrackSync(null, lofi)).toBe("replace");
  });

  it("keeps the current song when the next profile has no song", () => {
    expect(getProfileMusicTrackSync(ambient, null)).toBe("keep");
    expect(getProfileMusicTrackSync(null, null)).toBe("keep");
  });

  it("retries a failed song when the same profile opens again", () => {
    expect(shouldRetryProfileMusicTrack(ambient, ambient, true)).toBe(true);
    expect(shouldRetryProfileMusicTrack(ambient, ambient, false)).toBe(false);
    expect(shouldRetryProfileMusicTrack(ambient, lofi, true)).toBe(false);
    expect(shouldRetryProfileMusicTrack(null, ambient, true)).toBe(false);
    expect(shouldRetryProfileMusicTrack(ambient, null, true)).toBe(false);
  });
});

describe("floating music player route state", () => {
  it("opens when the visitor leaves a profile while the music is playing", () => {
    expect(
      nextProfileMusicRouteState(
        { floatingOpen: false, wasOnProfilePage: true },
        { onProfilePage: false, playing: true }
      )
    ).toEqual({ floatingOpen: true, wasOnProfilePage: false });
  });

  it("stays closed when the visitor leaves a profile with music paused", () => {
    expect(
      nextProfileMusicRouteState(
        { floatingOpen: false, wasOnProfilePage: true },
        { onProfilePage: false, playing: false }
      )
    ).toEqual({ floatingOpen: false, wasOnProfilePage: false });
  });

  it("keeps an open widget when the visitor leaves a profile with music paused", () => {
    expect(
      nextProfileMusicRouteState(
        { floatingOpen: true, wasOnProfilePage: true },
        { onProfilePage: false, playing: false }
      )
    ).toEqual({ floatingOpen: true, wasOnProfilePage: false });
  });

  it("keeps the floating widget state on other pages", () => {
    const open = { floatingOpen: true, wasOnProfilePage: false };
    expect(nextProfileMusicRouteState(open, { onProfilePage: false, playing: true })).toEqual(open);
    expect(nextProfileMusicRouteState(open, { onProfilePage: false, playing: false })).toEqual(open);

    const closed = { floatingOpen: false, wasOnProfilePage: false };
    expect(nextProfileMusicRouteState(closed, { onProfilePage: false, playing: true })).toEqual(closed);
  });

  it("keeps the floating widget state on a profile page until the profile decides", () => {
    expect(
      nextProfileMusicRouteState(
        { floatingOpen: true, wasOnProfilePage: false },
        { onProfilePage: true, playing: true }
      )
    ).toEqual({ floatingOpen: true, wasOnProfilePage: true });
    expect(
      nextProfileMusicRouteState(
        { floatingOpen: false, wasOnProfilePage: false },
        { onProfilePage: true, playing: true }
      )
    ).toEqual({ floatingOpen: false, wasOnProfilePage: true });
  });
});

describe("floating music player visibility", () => {
  const base = {
    floatingOpen: true,
    hasTrack: true,
    onProfilePage: false,
    profileOwnsTrack: false
  };

  it("shows on other pages while the floating widget is open with a track", () => {
    expect(shouldShowFloatingMusicPlayer(base)).toBe(true);
    expect(shouldShowFloatingMusicPlayer({ ...base, floatingOpen: false })).toBe(false);
    expect(shouldShowFloatingMusicPlayer({ ...base, hasTrack: false })).toBe(false);
  });

  it("hides on a profile page that has its own song", () => {
    expect(
      shouldShowFloatingMusicPlayer({ ...base, onProfilePage: true, profileOwnsTrack: true })
    ).toBe(false);
  });

  it("stays visible on a profile page with no song while the previous song plays", () => {
    expect(
      shouldShowFloatingMusicPlayer({ ...base, onProfilePage: true, profileOwnsTrack: false })
    ).toBe(true);
  });
});
