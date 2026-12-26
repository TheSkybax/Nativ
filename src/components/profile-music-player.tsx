"use client";

import type { ChangeEvent, CSSProperties } from "react";
import type { ProfileMusicTrack } from "@/lib/profile-music";
import { ProfileMusicCredit } from "@/components/profile-music-credit";
import {
  ProfileMusicToggleButton,
  ProfileMusicVolumeDial
} from "@/components/profile-music-controls";
import { useProfileMusic } from "@/components/profile-music-provider";

function formatPlaybackTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0:00";
  }

  const total = Math.floor(value);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Compact player on a profile. The audio itself lives in the shared provider,
 * so music keeps playing when the visitor leaves the profile. One saved choice
 * controls every profile: music stays paused until the visitor plays it, then
 * starts on later profiles until they pause it again. Browsers can still
 * refuse that start until the visitor interacts, so a refused attempt becomes
 * a paused player with a clear "press play" note.
 */
export function ProfileMusicPlayer({ track }: { track: ProfileMusicTrack }) {
  const {
    track: activeTrack,
    playbackState: activePlaybackState,
    currentTime: activeCurrentTime,
    duration: activeDuration,
    togglePlayback,
    seekTo
  } = useProfileMusic();
  const isCurrentTrack = activeTrack?.trackId === track.trackId;
  const playbackState = isCurrentTrack ? activePlaybackState : "loading";
  const currentTime = isCurrentTrack ? activeCurrentTime : 0;
  const duration = isCurrentTrack ? activeDuration : 0;
  const isPlaying = playbackState === "playing";
  const progressMax = duration > 0 ? duration : 0;
  const progress = progressMax > 0 ? Math.min(currentTime, progressMax) : 0;
  const progressPercent = progressMax > 0 ? (progress / progressMax) * 100 : 0;

  function seekFromInput(event: ChangeEvent<HTMLInputElement>) {
    const nextTime = Number(event.target.value);
    if (!Number.isFinite(nextTime)) {
      return;
    }
    seekTo(nextTime);
  }

  return (
    <div
      className={`profile-music${isPlaying ? " is-playing" : ""}`}
      role="group"
      aria-label="Profile music"
    >
      <span className="profile-music-art" aria-hidden="true">♫</span>
      <span className="profile-music-copy">
        <span className="profile-music-line">
          <strong className="profile-music-title">{track.title}</strong>
          <ProfileMusicCredit track={track} />
        </span>
      </span>
      <ProfileMusicVolumeDial />
      <ProfileMusicToggleButton
        title={track.title}
        isPlaying={isPlaying}
        disabled={playbackState === "unavailable"}
        onToggle={togglePlayback}
      />
      <div className="profile-music-timeline">
        <input
          className="profile-music-range"
          type="range"
          min={0}
          max={progressMax}
          step={0.1}
          value={progress}
          aria-label={`Music position for ${track.title}`}
          disabled={progressMax === 0 || playbackState === "unavailable"}
          onChange={seekFromInput}
          style={{ "--profile-music-progress": `${progressPercent}%` } as CSSProperties}
        />
        <span className="profile-music-time">
          {formatPlaybackTime(currentTime)} / {formatPlaybackTime(duration)}
        </span>
      </div>
      {playbackState === "blocked" ? (
        <p className="profile-music-status" role="status">
          Autoplay is blocked. Press play to start the music.
        </p>
      ) : null}
      {playbackState === "unavailable" ? (
        <p className="profile-music-status" role="status">
          This track could not load.
        </p>
      ) : null}
    </div>
  );
}
