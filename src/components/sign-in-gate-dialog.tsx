"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

export type SignInAction = "like" | "like-comment" | "comment" | "repost";

const actionCopy: Record<SignInAction, { title: string; description: string }> = {
  like: {
    title: "Sign in to like this post",
    description:
      "Reading is open to everyone. Sign in or create an account to like posts and join the conversation."
  },
  "like-comment": {
    title: "Sign in to like this comment",
    description:
      "Reading is open to everyone. Sign in or create an account to like comments and join the conversation."
  },
  comment: {
    title: "Sign in to comment",
    description:
      "You can read every comment as a guest. Sign in or create an account to add your own."
  },
  repost: {
    title: "Sign in to repost",
    description:
      "You can read every post as a guest. Sign in or create an account to share this post with your network."
  }
};

/**
 * Guest gate for member actions. It follows the image viewer's modal
 * behavior: portal, focus trap, Escape, backdrop click, scroll lock and an
 * inert app shell. The visitor stays on the page unless they choose Sign in
 * or Create account.
 */
export function SignInGateDialog({
  action,
  onClose
}: {
  action: SignInAction;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();
  const copy = actionCopy[action];

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const releaseDialog = useCallback(() => {
    // Remove inert before the parent returns focus to the trigger.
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

  return createPortal(
    <div className="sign-in-gate" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="sign-in-gate-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          ref={closeButtonRef}
          className="sign-in-gate-close"
          type="button"
          aria-label="Close sign-in prompt"
          onClick={releaseDialog}
        >
          <span aria-hidden="true">×</span>
        </button>
        {/* The body scrolls on short screens; the close button stays put. */}
        <div className="sign-in-gate-body">
          <div className="sign-in-gate-mark" aria-hidden="true">n</div>
          <p className="eyebrow">Members only</p>
          <h2 id={titleId}>{copy.title}</h2>
          <p className="muted" id={descriptionId}>{copy.description}</p>
          <div className="sign-in-gate-actions">
            <Link className="primary-action sign-in-gate-primary" href="/login">
              Sign in
            </Link>
            <Link className="sign-in-gate-secondary" href="/login?new=1">
              Create account
            </Link>
          </div>
          <p className="sign-in-gate-note">
            This demo makes an account from any email and password.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
