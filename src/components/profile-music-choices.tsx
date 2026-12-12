"use client";

import { useState } from "react";
import type { MusicMood } from "@/lib/personalization";
import { getProfileMusicTrack, profileMusicTracks } from "@/lib/profile-music";

export function ProfileMusicChoices({
  selected,
  initialExpanded = false,
  onSelect
}: {
  selected: MusicMood;
  initialExpanded?: boolean;
  onSelect: (mood: MusicMood) => void;
}) {
  const [expanded, setExpanded] = useState(initialExpanded);
  const selectedTrack = getProfileMusicTrack(selected);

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
          <span>{selectedTrack ? `${selectedTrack.title} · ${selectedTrack.artist}` : "No music"}</span>
        </div>
      ) : null}
      <div
        id="customization-profile-music-options"
        className="customization-music-options"
        hidden={!expanded}
      >
        <button
          className="customization-color-option customization-music-option"
          type="button"
          aria-pressed={selected === "none"}
          onClick={() => onSelect("none")}
        >
          <span className="customization-music-art is-muted" aria-hidden="true">—</span>
          <span className="customization-music-option-copy">
            <strong>No music</strong>
            <small>Silent profile</small>
          </span>
          {selected === "none" ? (
            <span className="customization-music-option-check" aria-hidden="true">✓</span>
          ) : null}
        </button>
        {profileMusicTracks.map((track) => (
          <button
            key={track.mood}
            className="customization-color-option customization-music-option"
            type="button"
            aria-pressed={selected === track.mood}
            onClick={() => onSelect(track.mood)}
          >
            <span className="customization-music-art" aria-hidden="true">♫</span>
            <span className="customization-music-option-copy">
              <strong>{track.title}</strong>
              <small>{track.genre} · {track.artist} · {track.license}</small>
            </span>
            {selected === track.mood ? (
              <span className="customization-music-option-check" aria-hidden="true">✓</span>
            ) : null}
          </button>
        ))}
      </div>
      {expanded ? (
        <p className="customization-music-note">
          Four royalty-free tracks. Selecting one plays it on your profile.
        </p>
      ) : null}
    </fieldset>
  );
}
