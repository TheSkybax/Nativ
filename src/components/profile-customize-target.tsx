"use client";

import type { ProfileCustomizationSection } from "@/lib/personalization";

// Controls inside a customizable area keep their own action.
const customizeControlSelector = [
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  "[contenteditable='true']",
  "[data-customize-ignore]",
  "[role='button']",
  "[role='slider']",
  "[role='checkbox']",
  "[role='switch']",
  "[role='radio']",
  "[role='tab']",
  "[role='combobox']",
  "[role='menuitem']",
  "[role='option']"
].join(", ");

/** True for clicks on a control that should not open the area popup. */
export function isCustomizeControlTarget(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest(customizeControlSelector));
}

/** Owner-only corner button that opens the focused popup for this area. */
export function CustomizeHandle({
  section,
  label,
  onOpen
}: {
  section: ProfileCustomizationSection;
  label: string;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  return (
    <button
      className="profile-customize-handle"
      type="button"
      data-customize-handle={section}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(event.currentTarget);
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M3 13h2.4l6.9-6.9-2.4-2.4L3 10.6V13Z" />
        <path d="m9.2 4.4 2.4 2.4" />
      </svg>
    </button>
  );
}
