import type { ProfileMusicTrack } from "../lib/profile-music";

export function ProfileMusicCredit({ track }: { track: ProfileMusicTrack }) {
  return (
    <span className="profile-music-credit">
      <a
        href={track.url}
        target="_blank"
        rel="noopener noreferrer"
        title="Open artist credit on Audius"
      >
        {track.artist}
      </a>
      {" · "}
      <a
        href={track.licenseUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={`${track.license} license terms`}
      >
        {track.license}
      </a>
    </span>
  );
}
