"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

export function FeedSearch({
  value,
  onChange,
  label,
  inputRef,
  recentTags = [],
  onRecentTagSelect,
  onSearchCommit
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
  inputRef: RefObject<HTMLInputElement | null>;
  recentTags?: readonly string[];
  onRecentTagSelect?: (tag: string) => void;
  onSearchCommit?: (query: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hasRecentTags = recentTags.length > 0;

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  function commitSearch() {
    if (value.trim()) {
      onSearchCommit?.(value);
    }
  }

  return (
    <div
      ref={wrapRef}
      className="feed-search"
      role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          commitSearch();
        }
      }}
    >
      <svg className="feed-search-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onClick={() => {
          if (hasRecentTags) {
            setOpen(true);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            if (value) {
              event.preventDefault();
              onChange("");
            }
            return;
          }
          if (event.key === "Enter") {
            setOpen(false);
            commitSearch();
            return;
          }
          if (event.key === "ArrowDown" && hasRecentTags) {
            event.preventDefault();
            if (open) {
              wrapRef.current?.querySelector<HTMLButtonElement>(".feed-search-recent-tag")?.focus();
            } else {
              setOpen(true);
            }
          }
        }}
        placeholder="Search posts or #tags"
        aria-label={label}
      />
      {value ? (
        <button
          className="feed-search-clear"
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setOpen(false);
            onChange("");
            inputRef.current?.focus();
          }}
        >
          ×
        </button>
      ) : null}
      {open && hasRecentTags ? (
        <div
          className="feed-search-dropdown"
          id="feed-search-recent"
          role="group"
          aria-label="Recently searched tags by the community"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              inputRef.current?.focus();
            }
          }}
        >
          <p className="feed-search-dropdown-title">Recently searched by the community</p>
          <div className="feed-search-dropdown-list">
            {recentTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="feed-search-recent-tag"
                onClick={() => {
                  onRecentTagSelect?.(tag);
                  setOpen(false);
                  inputRef.current?.focus();
                }}
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
