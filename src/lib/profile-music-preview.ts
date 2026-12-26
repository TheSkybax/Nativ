export type ProfileMusicPreviewStatus = "loading" | "playing" | "paused" | "error";

export type ProfileMusicPreviewState = {
  trackId: string;
  status: ProfileMusicPreviewStatus;
};

/** The part of HTMLAudioElement that the preview controller uses. */
export type ProfileMusicPreviewAudio = {
  src: string;
  readonly paused: boolean;
  readonly error: { readonly code: number; readonly message: string } | null;
  getAttribute(name: string): string | null;
  removeAttribute(name: string): void;
  play(): Promise<void>;
  pause(): void;
  load(): void;
};

export type ProfileMusicPreviewController = {
  toggle: (trackId: string) => Promise<void>;
  stop: () => void;
  destroy: () => void;
  handleEnded: () => void;
  handleError: () => void;
};

/**
 * Plays one short-listen preview at a time in a separate audio element.
 * It never changes the profile's saved song. A late play result or error from
 * a previous track is ignored, so fast clicks cannot overwrite newer state.
 */
export function createProfileMusicPreviewController({
  audio,
  getStreamUrl,
  onState
}: {
  audio: ProfileMusicPreviewAudio;
  getStreamUrl: (trackId: string) => string;
  onState: (state: ProfileMusicPreviewState | null) => void;
}): ProfileMusicPreviewController {
  let activeTrackId: string | null = null;
  let requestId = 0;
  let destroyed = false;

  function emit(state: ProfileMusicPreviewState | null) {
    if (!destroyed) {
      onState(state);
    }
  }

  async function playWithFeedback(trackId: string, request: number) {
    emit({ trackId, status: "loading" });
    try {
      await audio.play();
      if (request === requestId) {
        emit({ trackId, status: "playing" });
      }
    } catch {
      if (request === requestId) {
        emit({ trackId, status: audio.error ? "error" : "paused" });
      }
    }
  }

  async function toggle(trackId: string) {
    if (destroyed || !trackId) {
      return;
    }

    const streamUrl = getStreamUrl(trackId);
    if (!streamUrl) {
      return;
    }

    if (activeTrackId === trackId) {
      if (!audio.paused) {
        requestId += 1;
        audio.pause();
        emit({ trackId, status: "paused" });
        return;
      }

      const request = ++requestId;
      if (audio.error) {
        // A failed stream needs a new load before the next play attempt.
        audio.src = streamUrl;
        audio.load();
      }
      await playWithFeedback(trackId, request);
      return;
    }

    activeTrackId = trackId;
    const request = ++requestId;
    audio.src = streamUrl;
    audio.load();
    await playWithFeedback(trackId, request);
  }

  function stop() {
    requestId += 1;
    if (activeTrackId === null) {
      return;
    }
    activeTrackId = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    emit(null);
  }

  function destroy() {
    requestId += 1;
    destroyed = true;
    activeTrackId = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  function handleEnded() {
    if (activeTrackId !== null) {
      emit({ trackId: activeTrackId, status: "paused" });
    }
  }

  function handleError() {
    if (activeTrackId === null || !audio.getAttribute("src")) {
      return;
    }
    requestId += 1;
    emit({ trackId: activeTrackId, status: "error" });
  }

  return { toggle, stop, destroy, handleEnded, handleError };
}
