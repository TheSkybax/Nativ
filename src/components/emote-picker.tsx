"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";

type Emote = {
  glyph: string;
  label: string;
};

const emotes: readonly Emote[] = [
  { glyph: "😀", label: "Grinning face" },
  { glyph: "😂", label: "Face with tears of joy" },
  { glyph: "😊", label: "Smiling face" },
  { glyph: "😍", label: "Heart eyes" },
  { glyph: "😎", label: "Cool face" },
  { glyph: "🤔", label: "Thinking face" },
  { glyph: "😅", label: "Sweat smile" },
  { glyph: "🙃", label: "Upside-down face" },
  { glyph: "😉", label: "Winking face" },
  { glyph: "😢", label: "Sad face" },
  { glyph: "😭", label: "Crying face" },
  { glyph: "😡", label: "Angry face" },
  { glyph: "😱", label: "Shocked face" },
  { glyph: "🥳", label: "Party face" },
  { glyph: "🤯", label: "Mind blown" },
  { glyph: "😴", label: "Sleeping face" },
  { glyph: "🤗", label: "Hugging face" },
  { glyph: "😇", label: "Smiling angel" },
  { glyph: "😬", label: "Grimacing face" },
  { glyph: "🤞", label: "Crossed fingers" },
  { glyph: "🙌", label: "Raised hands" },
  { glyph: "👏", label: "Clapping hands" },
  { glyph: "👍", label: "Thumbs up" },
  { glyph: "👎", label: "Thumbs down" },
  { glyph: "💪", label: "Flexed arm" },
  { glyph: "🤝", label: "Handshake" },
  { glyph: "🤲", label: "Open hands" },
  { glyph: "👀", label: "Eyes" },
  { glyph: "🙏", label: "Folded hands" },
  { glyph: "❤️", label: "Red heart" },
  { glyph: "🔥", label: "Fire" },
  { glyph: "✨", label: "Sparkles" },
  { glyph: "🎉", label: "Confetti" },
  { glyph: "💡", label: "Light bulb" },
  { glyph: "🚀", label: "Rocket" },
  { glyph: "🌱", label: "Seedling" },
  { glyph: "☕", label: "Hot drink" },
  { glyph: "🍕", label: "Pizza" },
  { glyph: "🎮", label: "Video game" },
  { glyph: "📸", label: "Camera" },
  { glyph: "🎨", label: "Artist palette" },
  { glyph: "🎧", label: "Headphones" },
  { glyph: "🧠", label: "Brain" },
  { glyph: "🌙", label: "Crescent moon" },
  { glyph: "⚡", label: "Lightning" },
  { glyph: "📚", label: "Books" },
  { glyph: "🏆", label: "Trophy" },
  { glyph: "💬", label: "Speech balloon" }
];

/**
 * A smiley button that opens a small emote grid and inserts the chosen emote
 * at the caret in the field it belongs to. It never rewrites typed text, so
 * ASCII emotes such as :) stay exactly as they were written.
 */
export function EmotePicker({
  value,
  onChange,
  inputRef,
  label = "Add emote"
}: {
  value: string;
  onChange: (next: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | HTMLInputElement | null>;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [opensBelow, setOpensBelow] = useState(false);
  const [pendingCaret, setPendingCaret] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // The parent updates the field value and the caret moves right after, so
  // picking several emotes in a row keeps inserting at the caret.
  useEffect(() => {
    if (pendingCaret === null) {
      return;
    }

    const input = inputRef.current;
    setPendingCaret(null);
    if (!input) {
      return;
    }

    input.focus();
    input.setSelectionRange(pendingCaret, pendingCaret);
  }, [inputRef, pendingCaret]);

  useEffect(() => {
    if (!open) {
      return;
    }

    panelRef.current?.querySelector<HTMLButtonElement>(".emote-picker-option")?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleFocusIn(event: globalThis.FocusEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        // Close only the picker, even when it sits inside another dialog.
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function togglePanel() {
    if (open) {
      setOpen(false);
      return;
    }

    // The grid needs about 280px. Prefer opening downward, so the panel does
    // not cover the line being typed; go up only when the field is low on the
    // screen and downward space is the tighter side.
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpensBelow(spaceBelow >= 280 || spaceBelow >= spaceAbove);
    }

    setOpen(true);
  }

  function insertEmote(glyph: string) {
    const input = inputRef.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? value.length;
    onChange(`${value.slice(0, start)}${glyph}${value.slice(end)}`);
    setPendingCaret(start + glyph.length);
    setOpen(false);
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const columns = 8;
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns
    };

    if (!(event.key in moves) && event.key !== "Home" && event.key !== "End") {
      return;
    }

    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".emote-picker-option"));
    const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex < 0) {
      return;
    }

    event.preventDefault();
    let nextIndex = (currentIndex + (moves[event.key] ?? 0) + options.length) % options.length;
    if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    }

    options[nextIndex]?.focus();
  }

  return (
    <div className="emote-picker" ref={wrapRef}>
      <button
        ref={triggerRef}
        className="emote-picker-trigger"
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={togglePanel}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.5 14.2a4.2 4.2 0 0 0 7 0" />
          <path d="M9.2 9.6h.01M14.8 9.6h.01" />
        </svg>
      </button>
      {open ? (
        <div
          ref={panelRef}
          className={`emote-picker-panel${opensBelow ? " is-below" : ""}`}
          id={panelId}
          role="dialog"
          aria-label="Choose an emote"
          onKeyDown={handlePanelKeyDown}
        >
          <p className="emote-picker-label">Emotes</p>
          <div className="emote-picker-grid">
            {emotes.map((emote) => (
              <button
                key={emote.glyph}
                className="emote-picker-option"
                type="button"
                aria-label={emote.label}
                title={emote.label}
                onClick={() => insertEmote(emote.glyph)}
              >
                <span aria-hidden="true">{emote.glyph}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
