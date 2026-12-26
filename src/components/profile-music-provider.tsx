"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ProfileMusicTrack } from "@/lib/profile-music";
import {
  getProfileMusicTrackSync,
  isProfileMusicPage,
  nextProfileMusicRouteState,
  shouldRetryProfileMusicTrack,
  shouldShowFloatingMusicPlayer,
  type ProfileMusicRouteState
} from "@/lib/profile-music-session";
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

export type ProfileMusicPlaybackState =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "blocked"
  | "unavailable";

/** `null` means a real profile with no song; `"stop"` means no profile to show. */
export type ProfileMusicSyncTarget = ProfileMusicTrack | null | "stop" | undefined;

type ProfileMusicStateValue = {
  track: ProfileMusicTrack | null;
  playbackState: ProfileMusicPlaybackState;
  currentTime: number;
  duration: number;
  volume: number;
  floatingVisible: boolean;
};

type ProfileMusicControlsValue = {
  syncProfileTrack: (track: ProfileMusicTrack | null) => void;
  stopProfileMusic: () => void;
  togglePlayback: () => void;
  seekTo: (time: number) => void;
  changeVolume: (volume: number) => void;
  ensureGainGraph: () => void;
  closeFloatingPlayer: () => void;
};

const ProfileMusicStateContext = createContext<ProfileMusicStateValue | null>(null);
const ProfileMusicControlsContext = createContext<ProfileMusicControlsValue | null>(null);

/**
 * Keeps one audio element alive across route changes. A profile page tells it
 * which song belongs there; on other pages the same music plays on in the
 * floating widget once the visitor leaves a profile with music still playing.
 */
export function ProfileMusicProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isProfilePage = isProfileMusicPage(
    pathname,
    process.env.NEXT_PUBLIC_BASE_PATH ?? ""
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const attemptRef = useRef(0);
  const playRequestRef = useRef(0);
  const trackRef = useRef<ProfileMusicTrack | null>(null);
  const reloadRequestedRef = useRef(false);
  const nativeVolumeRef = useRef<boolean | null>(null);
  const gainGraphRef = useRef<ProfileMusicGainGraph | null>(null);
  const [track, setTrack] = useState<ProfileMusicTrack | null>(null);
  const [trackRevision, setTrackRevision] = useState(0);
  const [profileOwnsTrack, setProfileOwnsTrack] = useState(false);
  const [playbackState, setPlaybackState] = useState<ProfileMusicPlaybackState>("idle");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => readProfileMusicPlayback().volume);
  const volumeRef = useRef(volume);
  const [routeState, setRouteState] = useState<ProfileMusicRouteState>(() => ({
    floatingOpen: false,
    wasOnProfilePage: isProfilePage
  }));
  trackRef.current = track;

  const usesNativeVolume = useCallback((audio: HTMLAudioElement) => {
    if (nativeVolumeRef.current === null) {
      nativeVolumeRef.current = supportsNativeMediaVolume(audio);
    }
    return nativeVolumeRef.current === true;
  }, []);

  const applyVolume = useCallback(
    (audio: HTMLAudioElement, nextVolume: number) => {
      if (usesNativeVolume(audio)) {
        audio.volume = nextVolume;
        return;
      }

      const graph = gainGraphRef.current;
      if (graph) {
        graph.gain.gain.value = nextVolume;
      }
    },
    [usesNativeVolume]
  );

  const ensureGainGraph = useCallback(() => {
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
  }, [usesNativeVolume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const attempt = ++attemptRef.current;
    const savedPlayback = readProfileMusicPlayback();
    setCurrentTime(0);
    setDuration(0);

    if (!track) {
      reloadRequestedRef.current = false;
      setPlaybackState("idle");
      audio.pause();
      return;
    }

    if (reloadRequestedRef.current) {
      reloadRequestedRef.current = false;
      // A previous attempt for this song failed; load it again from the start.
      audio.load();
    }

    setPlaybackState("loading");
    applyVolume(audio, volumeRef.current);

    const syncTime = () => {
      if (attemptRef.current === attempt) {
        setCurrentTime(audio.currentTime);
      }
    };
    const syncDuration = () => {
      if (attemptRef.current === attempt) {
        setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      }
    };
    const markPlaying = () => {
      if (attemptRef.current === attempt) {
        setPlaybackState("playing");
      }
    };
    const markPaused = () => {
      if (attemptRef.current === attempt) {
        setPlaybackState((state) =>
          state === "blocked" || state === "unavailable" || state === "idle"
            ? state
            : "paused"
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
    playAttempt
      .then(markPlaying)
      .catch(() => {
        if (attemptRef.current === attempt) {
          setPlaybackState(audio.error ? "unavailable" : "blocked");
        }
      });

    return cleanup;
  }, [track, trackRevision, applyVolume, usesNativeVolume]);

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
  }, [volume, applyVolume]);

  useEffect(
    () => () => {
      // A quick trip to another page must still keep the last volume.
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

  useEffect(() => {
    const audio = audioRef.current;
    if (!isProfilePage) {
      setProfileOwnsTrack(false);
    }
    setRouteState((current) =>
      nextProfileMusicRouteState(current, {
        onProfilePage: isProfilePage,
        playing: audio ? !audio.paused : false
      })
    );
  }, [isProfilePage]);

  const syncProfileTrack = useCallback((nextTrack: ProfileMusicTrack | null) => {
    if (!nextTrack) {
      // A profile with no song does not take over the player. Keep the song
      // that is playing and show the floating widget for its controls.
      setProfileOwnsTrack(false);
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        setRouteState((current) => ({ ...current, floatingOpen: true }));
      }
      return;
    }

    setProfileOwnsTrack(true);
    setRouteState((current) => ({ ...current, floatingOpen: false }));

    if (
      shouldRetryProfileMusicTrack(
        trackRef.current,
        nextTrack,
        Boolean(audioRef.current?.error)
      )
    ) {
      reloadRequestedRef.current = true;
      setTrackRevision((revision) => revision + 1);
      return;
    }

    setTrack((current) =>
      getProfileMusicTrackSync(current, nextTrack) === "keep" ? current : nextTrack
    );
  }, []);

  const changeVolume = useCallback((nextVolume: number) => {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    // Keep the ref current before React renders, so a quick move to another
    // page still keeps the value the visitor just chose.
    volumeRef.current = clamped;
    setVolume(clamped);
  }, []);

  const togglePlayback = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !trackRef.current || audio.error) {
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
  }, [ensureGainGraph]);

  const seekTo = useCallback((nextTime: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(nextTime)) {
      return;
    }

    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  }, []);

  const teardownPlayer = useCallback(() => {
    playRequestRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setProfileOwnsTrack(false);
    setRouteState((current) => ({ ...current, floatingOpen: false }));
    setTrack(null);
    setPlaybackState("idle");
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const closeFloatingPlayer = useCallback(() => {
    writeProfileMusicPlayback({ playing: false });
    teardownPlayer();
  }, [teardownPlayer]);

  const stopProfileMusic = teardownPlayer;

  const controls = useMemo<ProfileMusicControlsValue>(
    () => ({
      syncProfileTrack,
      stopProfileMusic,
      togglePlayback,
      seekTo,
      changeVolume,
      ensureGainGraph,
      closeFloatingPlayer
    }),
    [
      syncProfileTrack,
      stopProfileMusic,
      togglePlayback,
      seekTo,
      changeVolume,
      ensureGainGraph,
      closeFloatingPlayer
    ]
  );
  const floatingVisible = shouldShowFloatingMusicPlayer({
    floatingOpen: routeState.floatingOpen,
    hasTrack: track !== null,
    onProfilePage: isProfilePage,
    profileOwnsTrack
  });
  const state = useMemo<ProfileMusicStateValue>(
    () => ({
      track,
      playbackState,
      currentTime,
      duration,
      volume,
      floatingVisible
    }),
    [track, playbackState, currentTime, duration, volume, floatingVisible]
  );

  return (
    <ProfileMusicControlsContext.Provider value={controls}>
      <ProfileMusicStateContext.Provider value={state}>
        <audio
          ref={audioRef}
          src={track?.src}
          crossOrigin="anonymous"
          preload="metadata"
          loop
        />
        {children}
      </ProfileMusicStateContext.Provider>
    </ProfileMusicControlsContext.Provider>
  );
}

export function useProfileMusicState() {
  const context = useContext(ProfileMusicStateContext);
  if (!context) {
    throw new Error("useProfileMusicState must be used within ProfileMusicProvider");
  }
  return context;
}

export function useProfileMusicControls() {
  const context = useContext(ProfileMusicControlsContext);
  if (!context) {
    throw new Error("useProfileMusicControls must be used within ProfileMusicProvider");
  }
  return context;
}

export function useProfileMusic() {
  const state = useProfileMusicState();
  const controls = useProfileMusicControls();
  return useMemo(() => ({ ...state, ...controls }), [state, controls]);
}

/**
 * Tells the player which song the open profile owns. Pass `undefined` while
 * the profile's saved choice is still loading, `null` when the profile has no
 * song (the current song keeps playing), and `"stop"` when the profile cannot
 * be shown (blocked, missing, or signed out).
 */
export function useProfileMusicTrack(target: ProfileMusicSyncTarget) {
  const { syncProfileTrack, stopProfileMusic } = useProfileMusicControls();
  useEffect(() => {
    if (target === undefined) {
      return;
    }
    if (target === "stop") {
      stopProfileMusic();
      return;
    }
    syncProfileTrack(target);
  }, [syncProfileTrack, stopProfileMusic, target]);
}
