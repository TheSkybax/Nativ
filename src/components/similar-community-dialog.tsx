"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { getCommunityHref } from "@/lib/communities";
import type { SimilarCommunityMatch } from "@/lib/community-creation";

/**
 * Warns that a draft looks like an existing community. It follows the app's
 * modal behavior: portal, focus trap, Escape, backdrop click, scroll lock and
 * an inert app shell. The person can open the existing space or continue.
 */
export function SimilarCommunityDialog({
  draftName,
  matches,
  onClose,
  onCreateAnyway
}: {
  draftName: string;
  matches: readonly SimilarCommunityMatch[];
  onClose: () => void;
  onCreateAnyway: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const releaseDialog = useCallback(() => {
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCloseRef.current();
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
          "a[href], button:not([disabled]), [tabindex='0']"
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

  const heading =
    matches.length === 1
      ? "A similar community already exists"
      : "Similar communities already exist";

  return createPortal(
    <div className="community-confirm" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="community-confirm-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="community-confirm-head">
          <div>
            <p className="eyebrow">Before you create it</p>
            <h2 id={titleId}>{heading}</h2>
          </div>
          <button
            ref={closeButtonRef}
            className="community-confirm-close"
            type="button"
            aria-label="Close similarity prompt"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="community-confirm-body">
          <p className="community-confirm-copy" id={descriptionId}>
            “{draftName}” looks close to {matches.length === 1 ? "this space" : "these spaces"}.{" "}
            {matches.length === 1 ? "Check it" : "Check them"} before you make another one.
          </p>

          <ul className="community-match-list">
            {matches.map((match) => (
              <li className="community-match" key={match.community.id}>
                <span className="community-match-icon" aria-hidden="true">
                  {match.community.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="community-match-copy">
                  <h3>{match.community.name}</h3>
                  <p>{match.community.description}</p>
                  <ul className="community-match-reasons">
                    {match.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  <Link
                    className="community-tool-button community-match-open"
                    href={getCommunityHref(match.community.slug)}
                  >
                    Open {match.community.name}
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          <p className="community-confirm-note">
            If your space has a different purpose and audience, you can still create it.
          </p>
        </div>

        <div className="community-confirm-actions">
          <button className="community-confirm-create" type="button" onClick={onCreateAnyway}>
            Create “{draftName}” anyway
          </button>
          <button className="community-confirm-cancel" type="button" onClick={releaseDialog}>
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
