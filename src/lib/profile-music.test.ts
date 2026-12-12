import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getProfileMusicTrack, profileMusicTracks } from "./profile-music";

describe("profile music catalog", () => {
  it("covers every selectable mood with one distinct track", () => {
    expect(profileMusicTracks.map((track) => track.mood)).toEqual([
      "ambient",
      "lofi",
      "acoustic",
      "indie"
    ]);
    expect(new Set(profileMusicTracks.map((track) => track.src)).size).toBe(profileMusicTracks.length);
  });

  it("resolves a track by mood and returns null for no music", () => {
    for (const track of profileMusicTracks) {
      expect(getProfileMusicTrack(track.mood)).toBe(track);
    }
    expect(getProfileMusicTrack("none")).toBeNull();
  });

  it("ships each public-domain audio file inside public/audio", () => {
    for (const track of profileMusicTracks) {
      expect(track.license).toBe("CC0");
      const publicPath = track.src.slice(track.src.indexOf("/audio/") + 1);
      expect(publicPath).toMatch(/^audio\/[a-z-]+\.(mp3|ogg)$/);
      expect(existsSync(join(process.cwd(), "public", publicPath))).toBe(true);
    }
  });
});
