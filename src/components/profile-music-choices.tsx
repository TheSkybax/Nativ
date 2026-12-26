"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AUDIUS_BROWSE_QUERY,
  getAudiusStreamUrl,
  searchAudiusTracks,
  toProfileMusicSelection,
  toProfileMusicTrack,
  type ProfileMusicSelection,
  type ProfileMusicTrack
} from "../lib/profile-music";
import {
  createProfileMusicPreviewController,
  type ProfileMusicPreviewController,
  type ProfileMusicPreviewState
} from "../lib/profile-music-preview";
import { readProfileMusicPlayback } from "../lib/profile-music-storage";

const SEARCH_DEBOUNCE_MS = 350;

type SearchStatus = "idle" | "loading" | "ready" | "error";

function PreviewButton({
  trackId,
  title,
  preview,
  onToggle
}: {
  trackId: string;
  title: string;
  preview: ProfileMusicPreviewState | null;
  onToggle: () => void;
}) {
  const isPlaying = preview?.trackId === trackId && preview.status === "playing";
  const isLoading = preview?.trackId === trackId && preview.status === "loading";
  const isError = preview?.trackId === trackId && preview.status === "error";
  const stateClass = isPlaying
    ? " is-playing"
    : isLoading
      ? " is-loading"
      : isError
        ? " is-error"
        : "";
  const label = isPlaying
    ? `Pause preview of ${title}`
    : isLoading
      ? `Cancel preview of ${title}`
      : isError
        ? `Retry preview of ${title}`
        : `Play preview of ${title}`;
  const tooltip = isPlaying
    ? "Pause preview"
    : isLoading
      ? "Cancel preview"
      : isError
        ? "Retry preview"
        : "Preview song";
  return (
    <button
      className={`customization-music-preview${stateClass}`}
      type="button"
      aria-label={label}
      aria-pressed={isPlaying}
      aria-busy={isLoading || undefined}
      title={tooltip}
      onClick={onToggle}
    >
      <span className="customization-music-art" aria-hidden="true">♫</span>
      <span className="customization-music-preview-badge" aria-hidden="true">
        {isLoading ? (
          <span className="customization-music-preview-spinner" />
        ) : (
          <svg viewBox="0 0 24 24">
            {isPlaying ? (
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
            ) : (
              <path d="M8 5v14l11-7z" />
            )}
          </svg>
        )}
      </span>
    </button>
  );
}

export function ProfileMusicChoices({
  selected,
  initialExpanded = false,
  onPreviewStart,
  onSelect
}: {
  selected: ProfileMusicSelection | null;
  initialExpanded?: boolean;
  onPreviewStart?: () => void;
  onSelect: (music: ProfileMusicSelection | null) => void;
}) {
  const [expanded, setExpanded] = useState(initialExpanded);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProfileMusicTrack[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [reloadCount, setReloadCount] = useState(0);
  const [preview, setPreview] = useState<ProfileMusicPreviewState | null>(null);
  const previewControllerRef = useRef<ProfileMusicPreviewController | null>(null);
  const inputId = useId();
  const statusId = useId();
  const resultsId = useId();
  const typedQuery = query.replace(/\s+/g, " ").trim();
  const showingBrowsePicks = typedQuery.length === 0;
  const selectedTrack = selected ? toProfileMusicTrack(selected) : null;

  const stopPreview = useCallback(() => {
    previewControllerRef.current?.stop();
  }, []);

  function getPreviewController() {
    if (!previewControllerRef.current) {
      const audio = new Audio();
      audio.preload = "none";
      try {
        audio.volume = readProfileMusicPlayback().volume;
      } catch {
        // iPhones ignore the native volume property.
      }
      const controller = createProfileMusicPreviewController({
        audio,
        getStreamUrl: getAudiusStreamUrl,
        onState: setPreview
      });
      audio.addEventListener("ended", controller.handleEnded);
      audio.addEventListener("error", controller.handleError);
      previewControllerRef.current = controller;
    }
    return previewControllerRef.current;
  }

  function togglePreview(track: ProfileMusicTrack) {
    const isPausing = preview?.trackId === track.trackId && preview.status === "playing";
    if (!isPausing) {
      onPreviewStart?.();
    }
    void getPreviewController().toggle(track.trackId);
  }

  function selectTrack(track: ProfileMusicTrack) {
    stopPreview();
    onSelect(toProfileMusicSelection(track));
  }

  function selectNoMusic() {
    stopPreview();
    onSelect(null);
  }

  useEffect(() => {
    if (!expanded) {
      return;
    }

    // A new search replaces the rows, so any preview from the old list ends.
    stopPreview();

    const activeQuery = query.replace(/\s+/g, " ").trim();
    const effectiveQuery = activeQuery || AUDIUS_BROWSE_QUERY;
    const isBrowse = activeQuery.length === 0;
    const controller = new AbortController();
    let active = true;

    setStatus("loading");
    setResults([]);

    const timeout = window.setTimeout(() => {
      searchAudiusTracks(effectiveQuery, { signal: controller.signal })
        .then((tracks) => {
          if (!active) {
            return;
          }
          setResults(tracks);
          setStatus("ready");
        })
        .catch((error: unknown) => {
          if (!active || controller.signal.aborted) {
            return;
          }
          if (error instanceof Error && error.name === "AbortError") {
            return;
          }
          setStatus("error");
        });
    }, isBrowse ? 0 : SEARCH_DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [expanded, query, reloadCount, stopPreview]);

  useEffect(() => {
    if (!expanded) {
      // The preview controls are hidden while the group is closed.
      stopPreview();
    }
  }, [expanded, stopPreview]);

  useEffect(() => {
    return () => {
      previewControllerRef.current?.destroy();
      previewControllerRef.current = null;
    };
  }, []);

  let statusText = "";
  if (status === "loading") {
    statusText = showingBrowsePicks
      ? "Loading commercial-safe picks from Audius..."
      : "Searching Audius...";
  } else if (status === "ready") {
    if (results.length === 0) {
      statusText = showingBrowsePicks
        ? "No commercial-safe picks are available right now. Try a search."
        : `No commercial-safe tracks found for "${typedQuery}". Try another song, artist, or genre.`;
    } else if (showingBrowsePicks) {
      statusText = `${results.length} commercial-safe ${results.length === 1 ? "pick" : "picks"} from Audius.`;
    } else {
      statusText = `${results.length} commercial-safe ${results.length === 1 ? "track" : "tracks"} found for "${typedQuery}".`;
    }
  }

  return (
    <fieldset
      className="customization-color-group customization-music-group"
      id="profile-music-customization"
    >
      <legend>
        <button
          className="customization-color-group-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls="customization-profile-music-options"
          onClick={() => setExpanded(!expanded)}
        >
          <span>Profile music</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={expanded ? "m3 10 5-5 5 5" : "m3 6 5 5 5-5"} />
          </svg>
        </button>
      </legend>
      {!expanded ? (
        <div className="customization-color-group-selection customization-music-selection">
          <span className="customization-music-art" aria-hidden="true">♫</span>
          <span>{selected ? `${selected.title} · ${selected.artist}` : "No music"}</span>
        </div>
      ) : null}
      <div
        id="customization-profile-music-options"
        className="customization-music-options"
        hidden={!expanded}
      >
        {selectedTrack ? (
          <div className="customization-music-current">
            <PreviewButton
              trackId={selectedTrack.trackId}
              title={selectedTrack.title}
              preview={preview}
              onToggle={() => togglePreview(selectedTrack)}
            />
            <span className="customization-music-option-copy">
              <strong title={selectedTrack.title}>{selectedTrack.title}</strong>
              <small>{selectedTrack.artist} · {selectedTrack.license} · Audius</small>
            </span>
          </div>
        ) : null}
        <button
          className="customization-color-option customization-music-option"
          type="button"
          aria-pressed={selected === null}
          onClick={selectNoMusic}
        >
          <span className="customization-music-art is-muted" aria-hidden="true">—</span>
          <span className="customization-music-option-copy">
            <strong>No music</strong>
            <small>Silent profile</small>
          </span>
          {selected === null ? (
            <span className="customization-music-option-check" aria-hidden="true">✓</span>
          ) : null}
        </button>
        <div className="customization-music-search">
          <label htmlFor={inputId}>Search Audius</label>
          <input
            id={inputId}
            type="search"
            value={query}
            placeholder="Song, artist, or genre"
            autoComplete="off"
            aria-describedby={statusId}
            aria-controls={resultsId}
            aria-busy={status === "loading"}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {status === "error" ? (
          <div className="customization-music-feedback" role="alert">
            <p>Could not load tracks from Audius. Check your connection and try again.</p>
            <button
              className="text-button"
              type="button"
              onClick={() => setReloadCount((count) => count + 1)}
            >
              Try again
            </button>
          </div>
        ) : null}
        {status !== "error" ? (
          <p
            id={statusId}
            className={`customization-music-note customization-music-status${status === "ready" && results.length === 0 ? " is-empty" : ""}`}
            role="status"
            aria-live="polite"
          >
            {statusText}
          </p>
        ) : null}
        <div
          id={resultsId}
          className="customization-music-results"
          aria-label={showingBrowsePicks ? "Commercial-safe Audius picks" : `Audius search results for ${typedQuery}`}
          aria-busy={status === "loading"}
        >
          {status === "ready" && results.length > 0 ? (
            <ul>
              {results.map((track) => {
                const isSelected = selected?.trackId === track.trackId;
                return (
                  <li key={track.trackId}>
                    <div className={`customization-music-row${isSelected ? " is-selected" : ""}`}>
                      <PreviewButton
                        trackId={track.trackId}
                        title={track.title}
                        preview={preview}
                        onToggle={() => togglePreview(track)}
                      />
                      <button
                        className="customization-music-select"
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => selectTrack(track)}
                      >
                        <span className="customization-music-option-copy">
                          <strong title={track.title}>{track.title}</strong>
                          <small>{track.artist} · {track.license}</small>
                        </span>
                        {isSelected ? (
                          <span className="customization-music-option-check" aria-hidden="true">✓</span>
                        ) : null}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
        {preview?.status === "error" ? (
          <p className="customization-music-note" role="alert">
            Could not preview that track. Press its note picture to try again.
          </p>
        ) : null}
        <p className="customization-music-note">
          Only commercial-safe tracks (CC BY, CC BY-SA, and CC BY-ND) appear. Press the note picture to preview a song before you choose it. Music streams from Audius and shows the artist and license credit on your player.
        </p>
      </div>
    </fieldset>
  );
}
