import { describe, expect, it } from "vitest";
import type { ProfileMusicSelection } from "./profile-music";
import {
  defaultProfileMusicPlayback,
  getProfileMusicPreference,
  parseProfileMusicPlayback,
  parseProfileMusicPreferences,
  serializeProfileMusicPlayback,
  serializeProfileMusicPreferences,
  type ProfileMusicPreferences
} from "./profile-music-storage";

const lofiTrack: ProfileMusicSelection = {
  trackId: "ng9rl",
  title: "lofi type beat",
  artist: "[bsdu]",
  url: "https://audius.co/bsdu/lofi-type-beat-14815",
  license: "CC BY"
};

describe("profile music preferences", () => {
  it("keeps valid Audius selections and no-music entries, and drops legacy moods or bad data", () => {
    const raw = JSON.stringify({
      "user-1": lofiTrack,
      "user-2": "none",
      "user-3": "ambient",
      "user-4": "indie",
      "user-5": {
        ...lofiTrack,
        license: "All rights reserved",
        extraField: "should not survive"
      },
      "user-6": { ...lofiTrack, trackId: "ng9rl", extraField: "dropped" },
      "user-7": 3,
      "": "none"
    });

    expect(parseProfileMusicPreferences(raw)).toEqual({
      "user-1": lofiTrack,
      "user-2": "none",
      "user-6": lofiTrack
    });
  });

  it("drops derived or malformed fields from a saved selection", () => {
    const parsed = parseProfileMusicPreferences(
      JSON.stringify({
        "user-1": {
          ...lofiTrack,
          src: "https://api.audius.co/v1/tracks/ng9rl/stream",
          licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
        },
        "user-2": {
          ...lofiTrack,
          license: "CC0"
        },
        "user-3": {
          ...lofiTrack,
          url: "https://example.com/not-audius"
        }
      })
    );

    expect(parsed).toEqual({ "user-1": lofiTrack });
  });

  it("returns an empty map for missing or broken storage data", () => {
    expect(parseProfileMusicPreferences(null)).toEqual({});
    expect(parseProfileMusicPreferences("{oops")).toEqual({});
    expect(parseProfileMusicPreferences("[]")).toEqual({});
    expect(parseProfileMusicPreferences("null")).toEqual({});
  });

  it("round-trips a map and looks up one profile's choice", () => {
    const preferences: ProfileMusicPreferences = {
      "user-1": lofiTrack,
      "user-2": "none"
    };
    const parsed = parseProfileMusicPreferences(
      serializeProfileMusicPreferences(preferences)
    );

    expect(getProfileMusicPreference(parsed, "user-1")).toEqual(lofiTrack);
    expect(getProfileMusicPreference(parsed, "user-2")).toBe("none");
    expect(getProfileMusicPreference(parsed, "user-3")).toBeNull();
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
