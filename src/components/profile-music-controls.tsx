"use client";

import { useRef } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import {
  useProfileMusicControls,
  useProfileMusicState
} from "@/components/profile-music-provider";

export function ProfileMusicVolumeDial() {
  const { volume } = useProfileMusicState();
  const { changeVolume, ensureGainGraph } = useProfileMusicControls();
  const volumeKnobRef = useRef<HTMLDivElement | null>(null);
  const volumePointerRef = useRef<number | null>(null);
  const volumePercent = Math.round(volume * 100);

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

  return (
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
  );
}

export function ProfileMusicToggleButton({
  title,
  isPlaying,
  disabled = false,
  onToggle
}: {
  title: string;
  isPlaying: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      className="profile-music-toggle"
      type="button"
      aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
      aria-pressed={isPlaying}
      disabled={disabled}
      onClick={onToggle}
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
  );
}
