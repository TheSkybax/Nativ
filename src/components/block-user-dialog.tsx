"use client";

import { useCallback, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

export type BlockUserDialogTarget = {
  userId: string;
  displayName: string;
  username: string;
};

/**
 * Confirmation pop-up for blocking a person from their profile. It follows
 * the app's modal behavior: portal, focus trap, Escape, backdrop click, scroll
 * lock and an inert app shell.
 */
export function BlockUserDialog({
  target,
  onCancel,
  onConfirm
}: {
  target: BlockUserDialogTarget;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCancelRef = useRef(onCancel);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  const releaseDialog = useCallback(() => {
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCancelRef.current();
  }, []);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        releaseDialog();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), a[href], [tabindex='0']"
        )
      ];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (shell && !wasInert) {
        shell.removeAttribute("inert");
      }
      document.body.style.overflow = previousOverflow;
    };
  }, [releaseDialog]);

  return createPortal(
    <div className="community-confirm block-user-confirm" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="community-confirm-panel block-user-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="community-confirm-head">
          <div>
            <p className="eyebrow">Privacy</p>
            <h2 id={titleId}>Block {target.displayName}?</h2>
            <p className="block-user-handle">@{target.username}</p>
          </div>
          <button
            ref={closeButtonRef}
            className="community-confirm-close"
            type="button"
            aria-label="Close block confirmation"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="community-confirm-body">
          <p className="community-confirm-copy" id={descriptionId}>
            Blocking works both ways. Neither of you will see the other&apos;s
            posts, comments, or profile. You cannot send each other mail or
            follow each other.
          </p>
          <p className="community-confirm-note">
            You can unblock {target.displayName} at any time in Settings.
          </p>
        </div>

        <div className="community-confirm-actions">
          <button
            className="community-member-action-confirm is-ban block-user-confirm-button"
            type="button"
            onClick={onConfirm}
          >
            Block
          </button>
          <button
            className="community-confirm-cancel"
            type="button"
            onClick={releaseDialog}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
