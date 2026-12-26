import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toProfileMusicTrack, type ProfileMusicSelection } from "../lib/profile-music";
import { ProfileMusicChoices } from "./profile-music-choices";
import { ProfileMusicCredit } from "./profile-music-credit";

const selection: ProfileMusicSelection = {
  trackId: "ng9rl",
  title: "lofi type beat",
  artist: "[bsdu]",
  url: "https://audius.co/bsdu/lofi-type-beat-14815",
  license: "CC BY"
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ProfileMusicChoices", () => {
  it("shows an Audius search field and commercial-safe note instead of the old fixed tracks", () => {
    const markup = renderToStaticMarkup(
      <ProfileMusicChoices selected={null} initialExpanded onSelect={() => {}} />
    );

    expect(markup).toContain('type="search"');
    expect(markup).toContain("Search Audius");
    expect(markup).toContain("No music");
    expect(markup).toContain("Only commercial-safe tracks (CC BY, CC BY-SA, and CC BY-ND) appear.");
    expect(markup).toContain("Press the note picture to preview a song before you choose it.");
    expect(markup).not.toContain("Play preview of");
    expect(markup).not.toContain("The Fade");
    expect(markup).not.toContain("Chill lofi inspired");
    expect(markup).not.toContain("Flute and Guitar");
    expect(markup).not.toContain("Aimless Autumn");
  });

  it("shows the selected Audius track in the collapsed summary", () => {
    const markup = renderToStaticMarkup(
      <ProfileMusicChoices selected={selection} onSelect={() => {}} />
    );

    expect(markup).toContain("lofi type beat · [bsdu]");
    expect(markup).toContain('class="customization-music-options" hidden=""');
  });

  it("puts a preview play button over the music note of the selected track", () => {
    const markup = renderToStaticMarkup(
      <ProfileMusicChoices selected={selection} initialExpanded onSelect={() => {}} />
    );

    expect(markup).toContain('class="customization-music-preview"');
    expect(markup).toContain('aria-label="Play preview of lofi type beat"');
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).toContain('title="Preview song"');
    expect(markup).toContain('class="customization-music-preview-badge"');
    expect(markup).toContain('d="M8 5v14l11-7z"');
  });

  it("renders linked artist and license credit for player bars", () => {
    vi.stubEnv("NEXT_PUBLIC_AUDIUS_API_KEY", "");
    const track = toProfileMusicTrack(selection)!;
    const markup = renderToStaticMarkup(<ProfileMusicCredit track={track} />);

    expect(markup).toContain('href="https://audius.co/bsdu/lofi-type-beat-14815"');
    expect(markup).toContain('href="https://creativecommons.org/licenses/by/4.0/"');
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain("[bsdu]");
    expect(markup).toContain(">CC BY<");
  });
});
