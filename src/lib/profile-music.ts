import type { MusicMood } from "./personalization";

export type ProfileMusicTrack = {
  mood: Exclude<MusicMood, "none">;
  genre: string;
  title: string;
  artist: string;
  license: string;
  src: string;
};

const audioBasePath = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/audio`;

/**
 * Four CC0 tracks from OpenGameArt, stored under public/audio so a profile
 * never depends on a third-party stream. Sources:
 * - The Fade / Breadman: https://opengameart.org/content/the-fade
 * - Chill lofi inspired / omfgdude: https://opengameart.org/content/chill-lofi-inspired
 * - Flute and Guitar / Pro Sensory: https://opengameart.org/content/flute-and-guitar
 * - Aimless Autumn / Icerider007: https://opengameart.org/content/aimless-autumn
 */
export const profileMusicTracks: readonly ProfileMusicTrack[] = [
  {
    mood: "ambient",
    genre: "Ambient",
    title: "The Fade",
    artist: "Breadman",
    license: "CC0",
    src: `${audioBasePath}/the-fade.mp3`
  },
  {
    mood: "lofi",
    genre: "Lo-fi",
    title: "Chill lofi inspired",
    artist: "omfgdude",
    license: "CC0",
    src: `${audioBasePath}/chill-lofi.mp3`
  },
  {
    mood: "acoustic",
    genre: "Acoustic",
    title: "Flute and Guitar",
    artist: "Pro Sensory",
    license: "CC0",
    src: `${audioBasePath}/flute-and-guitar.mp3`
  },
  {
    mood: "indie",
    genre: "Indie",
    title: "Aimless Autumn",
    artist: "Icerider007",
    license: "CC0",
    src: `${audioBasePath}/aimless-autumn.mp3`
  }
];

export function getProfileMusicTrack(mood: MusicMood): ProfileMusicTrack | null {
  if (mood === "none") {
    return null;
  }

  return profileMusicTracks.find((track) => track.mood === mood) ?? null;
}
