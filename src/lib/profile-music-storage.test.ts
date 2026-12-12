import { describe, expect, it } from "vitest";
import {
  defaultProfileMusicPlayback,
  getProfileMusicPreference,
  parseProfileMusicPlayback,
  parseProfileMusicPreferences,
  serializeProfileMusicPlayback,
  serializeProfileMusicPreferences,
  type ProfileMusicPreferences
} from "./profile-music-storage";

describe("profile music preferences", () => {
  it("keeps valid profile moods and drops malformed entries", () => {
    const raw = JSON.stringify({
      "user-1": "indie",
      "user-2": "none",
      "user-3": "metal",
      "user-4": 3,
      "": "lofi"
    });

    expect(parseProfileMusicPreferences(raw)).toEqual({
      "user-1": "indie",
      "user-2": "none"
    });
  });

  it("returns an empty map for missing or broken storage data", () => {
    expect(parseProfileMusicPreferences(null)).toEqual({});
    expect(parseProfileMusicPreferences("{oops")).toEqual({});
    expect(parseProfileMusicPreferences("[]")).toEqual({});
    expect(parseProfileMusicPreferences("null")).toEqual({});
  });

  it("round-trips a map and looks up one profile's choice", () => {
    const preferences: ProfileMusicPreferences = { "user-1": "acoustic" };
    const parsed = parseProfileMusicPreferences(
      serializeProfileMusicPreferences(preferences)
    );

    expect(getProfileMusicPreference(parsed, "user-1")).toBe("acoustic");
    expect(getProfileMusicPreference(parsed, "user-2")).toBeNull();
  });
});

describe("profile music playback", () => {
  it("starts paused at full volume when there is no saved choice", () => {
    expect(parseProfileMusicPlayback(null)).toEqual(defaultProfileMusicPlayback);
  });

  it("reads the shared play state and keeps volume in range", () => {
    expect(parseProfileMusicPlayback('{"playing":true,"volume":0.35}')).toEqual({
      playing: true,
      volume: 0.35
    });
    expect(parseProfileMusicPlayback('{"playing":false,"volume":2}')).toEqual({
      playing: false,
      volume: 1
    });
    expect(parseProfileMusicPlayback('{"playing":true,"volume":-1}')).toEqual({
      playing: true,
      volume: 0
    });
  });

  it("falls back safely for broken or malformed data", () => {
    expect(parseProfileMusicPlayback("{oops")).toEqual(defaultProfileMusicPlayback);
    expect(parseProfileMusicPlayback("[]")).toEqual(defaultProfileMusicPlayback);
    expect(parseProfileMusicPlayback('{"playing":"yes","volume":"loud"}')).toEqual(
      defaultProfileMusicPlayback
    );
  });

  it("round-trips the saved playback choice", () => {
    expect(
      parseProfileMusicPlayback(
        serializeProfileMusicPlayback({ playing: true, volume: 0.6 })
      )
    ).toEqual({ playing: true, volume: 0.6 });
  });
});
