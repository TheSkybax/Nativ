import { describe, expect, it } from "vitest";
import {
  getProfileMusicPreference,
  parseProfileMusicPreferences,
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
