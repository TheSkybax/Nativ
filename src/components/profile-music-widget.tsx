"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { ProfileMusicCredit } from "@/components/profile-music-credit";
import {
  ProfileMusicToggleButton,
  ProfileMusicVolumeDial
} from "@/components/profile-music-controls";
import {
  useProfileMusic,
  type ProfileMusicPlaybackState
} from "@/components/profile-music-provider";
import type { ProfileMusicTrack } from "@/lib/profile-music";

const DRAG_MARGIN = 8;
const INTERACTIVE_SELECTOR = "button, a, input, [role='slider']";

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  originLeft: number;
  originTop: number;
  width: number;
  height: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Shows the shared player as a draggable mini widget once the visitor leaves
 * a profile with music still playing. It also stays on a profile with no song,
 * so the current song can keep playing there.
 */
export function ProfileMusicFloatingPlayer() {
  const {
    track,
    playbackState,
    floatingVisible,
    togglePlayback,
    closeFloatingPlayer
  } = useProfileMusic();

  if (!floatingVisible || !track) {
    return null;
  }

  return (
    <FloatingMusicPlayer
      track={track}
      playbackState={playbackState}
      onToggle={togglePlayback}
      onClose={closeFloatingPlayer}
    />
  );
}

function FloatingMusicPlayer({
  track,
  playbackState,
  onToggle,
  onClose
}: {
  track: ProfileMusicTrack;
  playbackState: ProfileMusicPlaybackState;
  onToggle: () => void;
  onClose: () => void;
}) {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const isPlaying = playbackState === "playing";
  const hasStatus = playbackState === "blocked" || playbackState === "unavailable";

  useEffect(() => {
    function keepInsideViewport() {
      const widget = widgetRef.current;
      if (!widget) {
        return;
      }

      setPosition((current) => {
        if (!current) {
          return current;
        }
        const maxLeft = Math.max(
          DRAG_MARGIN,
          window.innerWidth - widget.offsetWidth - DRAG_MARGIN
        );
        const maxTop = Math.max(
          DRAG_MARGIN,
          window.innerHeight - widget.offsetHeight - DRAG_MARGIN
        );
        const left = clamp(current.left, DRAG_MARGIN, maxLeft);
        const top = clamp(current.top, DRAG_MARGIN, maxTop);
        return left === current.left && top === current.top ? current : { left, top };
      });
    }

    window.addEventListener("resize", keepInsideViewport);
    return () => window.removeEventListener("resize", keepInsideViewport);
  }, []);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    if (event.target instanceof Element && event.target.closest(INTERACTIVE_SELECTOR)) {
      return;
    }

    const widget = widgetRef.current;
    if (!widget) {
      return;
    }

    const bounds = widget.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: bounds.left,
      originTop: bounds.top,
      width: bounds.width,
      height: bounds.height
    };
    setPosition({ left: bounds.left, top: bounds.top });
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some pointers cannot be captured; the drag still works over the widget.
    }
    event.preventDefault();
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    const maxLeft = Math.max(
      DRAG_MARGIN,
      window.innerWidth - drag.width - DRAG_MARGIN
    );
    const maxTop = Math.max(
      DRAG_MARGIN,
      window.innerHeight - drag.height - DRAG_MARGIN
    );
    setPosition({
      left: clamp(drag.originLeft + event.clientX - drag.startX, DRAG_MARGIN, maxLeft),
      top: clamp(drag.originTop + event.clientY - drag.startY, DRAG_MARGIN, maxTop)
    });
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // The pointer may already be released.
      }
    }
  }

  return (
    <div
      ref={widgetRef}
      className={`profile-music profile-music-widget${isPlaying ? " is-playing" : ""}${dragging ? " is-dragging" : ""}${hasStatus ? " has-status" : ""}`}
      role="group"
      aria-label="Profile music player"
      style={
        position
          ? { left: position.left, top: position.top, right: "auto", bottom: "auto" }
          : undefined
      }
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <span className="profile-music-art" aria-hidden="true">♫</span>
      <span className="profile-music-copy" title="Drag to move">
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
        onToggle={onToggle}
      />
      <button
        className="profile-music-close"
        type="button"
        aria-label="Close music player"
        title="Close music player"
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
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
