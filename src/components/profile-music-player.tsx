"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, KeyboardEvent, PointerEvent } from "react";
import type { ProfileMusicTrack } from "@/lib/profile-music";
import {
  readProfileMusicPlayback,
  writeProfileMusicPlayback
} from "@/lib/profile-music-storage";
import {
  createProfileMusicGainGraph,
  resumeProfileMusicContext,
  supportsNativeMediaVolume,
  type ProfileMusicGainGraph
} from "@/lib/profile-music-volume";

type PlaybackState = "loading" | "playing" | "paused" | "blocked" | "unavailable";

function formatPlaybackTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0:00";
  }

  const total = Math.floor(value);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Compact profile player. One saved choice controls every profile: music
 * stays paused until the visitor plays it, then starts on later profiles
 * until they pause it again. Browsers can still refuse that start until the
 * visitor interacts, so a refused attempt becomes a paused player with a
 * clear "press play" note.
 */
export function ProfileMusicPlayer({ track }: { track: ProfileMusicTrack }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const attemptRef = useRef(0);
  const playRequestRef = useRef(0);
  const [playbackState, setPlaybackState] = useState<PlaybackState>("loading");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => readProfileMusicPlayback().volume);
  const volumeRef = useRef(volume);
  const volumeKnobRef = useRef<HTMLDivElement | null>(null);
  const volumePointerRef = useRef<number | null>(null);
  const nativeVolumeRef = useRef<boolean | null>(null);
  const gainGraphRef = useRef<ProfileMusicGainGraph | null>(null);

  function usesNativeVolume(audio: HTMLAudioElement) {
    if (nativeVolumeRef.current === null) {
      nativeVolumeRef.current = supportsNativeMediaVolume(audio);
    }
    return nativeVolumeRef.current === true;
  }

  function applyVolume(audio: HTMLAudioElement, nextVolume: number) {
    if (usesNativeVolume(audio)) {
      audio.volume = nextVolume;
      return;
    }

    const graph = gainGraphRef.current;
    if (graph) {
      graph.gain.gain.value = nextVolume;
    }
  }

  function ensureGainGraph() {
    const audio = audioRef.current;
    if (!audio || usesNativeVolume(audio)) {
      return;
    }

    const existing = gainGraphRef.current;
    if (existing) {
      resumeProfileMusicContext(existing.context);
      return;
    }

    const graph = createProfileMusicGainGraph(audio, volumeRef.current);
    if (!graph) {
      return;
    }

    try {
      audio.volume = 1;
    } catch {
      // iPhones ignore the native property; the gain node controls playback.
    }
    gainGraphRef.current = graph;
    resumeProfileMusicContext(graph.context);
  }

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const attempt = ++attemptRef.current;
    const savedPlayback = readProfileMusicPlayback();
    setCurrentTime(0);
    setDuration(0);
    setPlaybackState("loading");
    applyVolume(audio, volumeRef.current);

    const syncTime = () => setCurrentTime(audio.currentTime);
    const syncDuration = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const markPlaying = () => {
      if (attemptRef.current === attempt) {
        setPlaybackState("playing");
      }
    };
    const markPaused = () => {
      if (attemptRef.current === attempt) {
        setPlaybackState((state) =>
          state === "blocked" || state === "unavailable" ? state : "paused"
        );
      }
    };
    const markUnavailable = () => {
      if (attemptRef.current === attempt) {
        setPlaybackState("unavailable");
      }
    };

    audio.addEventListener("timeupdate", syncTime);
    audio.addEventListener("loadedmetadata", syncDuration);
    audio.addEventListener("durationchange", syncDuration);
    audio.addEventListener("play", markPlaying);
    audio.addEventListener("pause", markPaused);
    audio.addEventListener("error", markUnavailable);

    const cleanup = () => {
      audio.removeEventListener("timeupdate", syncTime);
      audio.removeEventListener("loadedmetadata", syncDuration);
      audio.removeEventListener("durationchange", syncDuration);
      audio.removeEventListener("play", markPlaying);
      audio.removeEventListener("pause", markPaused);
      audio.removeEventListener("error", markUnavailable);

      // Invalidate a play promise that this effect started so a late rejection
      // from a track switch cannot overwrite the next track's state.
      attemptRef.current += 1;
      audio.pause();
    };

    if (!savedPlayback.playing) {
      setPlaybackState("paused");
      return cleanup;
    }

    // Without native volume, wait for a gesture that can also create and
    // resume the gain graph, so music never starts at full volume first.
    if (!usesNativeVolume(audio)) {
      setPlaybackState("blocked");
      return cleanup;
    }

    const playAttempt = audio.play();
    playAttempt.then(markPlaying).catch(() => {
      if (attemptRef.current === attempt) {
        setPlaybackState(audio.error ? "unavailable" : "blocked");
      }
    });

    return cleanup;
  }, [track.src]);

  useEffect(() => {
    volumeRef.current = volume;
    const audio = audioRef.current;
    if (audio) {
      applyVolume(audio, volume);
    }

    // A drag changes the volume many times. Save the settled value instead of
    // writing storage on every pointer move.
    const timeout = window.setTimeout(() => {
      writeProfileMusicPlayback({ volume });
    }, 180);
    return () => window.clearTimeout(timeout);
  }, [volume]);

  useEffect(
    () => () => {
      // A quick trip to another profile must still keep the last volume.
      writeProfileMusicPlayback({ volume: volumeRef.current });
      const graph = gainGraphRef.current;
      gainGraphRef.current = null;
      if (graph) {
        try {
          graph.source.disconnect();
          graph.gain.disconnect();
        } catch {
          // The audio graph may already be tearing down.
        }
        void graph.context.close().catch(() => {});
      }
    },
    []
  );

  function changeVolume(nextVolume: number) {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    // Keep the ref current before React renders, so a quick trip to another
    // profile still saves the value the visitor just chose.
    volumeRef.current = clamped;
    setVolume(clamped);
  }

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio || playbackState === "unavailable") {
      return;
    }

    if (!audio.paused) {
      // A pause also cancels the saved result of a play request that is still
      // waiting to resolve, so a late success cannot turn music back on.
      playRequestRef.current += 1;
      audio.pause();
      writeProfileMusicPlayback({ playing: false });
      return;
    }

    ensureGainGraph();
    const request = ++playRequestRef.current;
    setPlaybackState("loading");
    try {
      await audio.play();
      if (playRequestRef.current === request) {
        writeProfileMusicPlayback({ playing: true });
      }
    } catch {
      if (playRequestRef.current === request) {
        setPlaybackState(audio.error ? "unavailable" : "blocked");
      }
    }
  }

  function seekTo(event: ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    const nextTime = Number(event.target.value);
    if (!audio || !Number.isFinite(nextTime)) {
      return;
    }

    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  function updateVolumeFromPointer(clientX: number, clientY: number) {
    const knob = volumeKnobRef.current;
    if (!knob) {
      return;
    }

    const bounds = knob.getBoundingClientRect();
    const offsetX = clientX - (bounds.left + bounds.width / 2);
    const offsetY = clientY - (bounds.top + bounds.height / 2);
    // The exact center has no meaningful angle. Ignore tiny offsets so a
    // centered click does not jump the volume to a random corner.
    if (Math.hypot(offsetX, offsetY) < 4) {
      return;
    }

    // The dial turns 270 degrees, from bottom-left (0%) through the top to
    // bottom-right (100%). The bottom quarter is a dead zone.
    const clockwiseFromTop =
      (Math.atan2(offsetY, offsetX) * (180 / Math.PI) + 90 + 360) % 360;
    const progress = (clockwiseFromTop - 225 + 360) % 360;
    if (progress > 270) {
      return;
    }

    changeVolume(progress / 270);
  }

  function startVolumeDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    ensureGainGraph();
    event.currentTarget.focus();
    volumePointerRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some pointers cannot be captured; the drag still works over the dial.
    }
    updateVolumeFromPointer(event.clientX, event.clientY);
  }

  function moveVolumeDrag(event: PointerEvent<HTMLDivElement>) {
    if (volumePointerRef.current !== event.pointerId) {
      return;
    }

    event.preventDefault();
    updateVolumeFromPointer(event.clientX, event.clientY);
  }

  function endVolumeDrag(event: PointerEvent<HTMLDivElement>) {
    if (volumePointerRef.current !== event.pointerId) {
      return;
    }

    volumePointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleVolumeKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.05;
    let nextVolume: number | null = null;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      nextVolume = volume + step;
    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      nextVolume = volume - step;
    } else if (event.key === "Home") {
      nextVolume = 0;
    } else if (event.key === "End") {
      nextVolume = 1;
    }

    if (nextVolume === null) {
      return;
    }

    event.preventDefault();
    ensureGainGraph();
    changeVolume(nextVolume);
  }

  const isPlaying = playbackState === "playing";
  const volumePercent = Math.round(volume * 100);
  const progressMax = duration > 0 ? duration : 0;
  const progress = progressMax > 0 ? Math.min(currentTime, progressMax) : 0;
  const progressPercent = progressMax > 0 ? (progress / progressMax) * 100 : 0;

  return (
    <div
      className={`profile-music${isPlaying ? " is-playing" : ""}`}
      role="group"
      aria-label="Profile music"
    >
      <audio ref={audioRef} src={track.src} preload="metadata" loop />
      <span className="profile-music-art" aria-hidden="true">♫</span>
      <span className="profile-music-copy">
        <span className="profile-music-line">
          <strong className="profile-music-title">{track.title}</strong>
          <span className="profile-music-credit">{track.artist} · {track.license}</span>
        </span>
      </span>
      <div
        ref={volumeKnobRef}
        className="profile-music-volume"
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={volumePercent}
        aria-valuetext={`${volumePercent} percent`}
        title={`Volume ${volumePercent}%`}
        style={{
          "--volume-turn": `${volume * 270}deg`,
          "--volume-angle": `${-135 + volume * 270}deg`
        } as CSSProperties}
        onPointerDown={startVolumeDrag}
        onPointerMove={moveVolumeDrag}
        onPointerUp={endVolumeDrag}
        onPointerCancel={endVolumeDrag}
        onKeyDown={handleVolumeKeyDown}
      />
      <button
        className="profile-music-toggle"
        type="button"
        aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        aria-pressed={isPlaying}
        disabled={playbackState === "unavailable"}
        onClick={togglePlayback}
      >
        {isPlaying ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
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
          onChange={seekTo}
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
