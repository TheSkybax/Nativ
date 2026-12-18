"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  communityKickRejoinCooldownDays,
  maxCommunityModerationReasonLength
} from "@/lib/community-admin";

export type CommunityMemberAction = "kick" | "ban";

export type CommunityMemberActionTarget = {
  userId: string;
  displayName: string;
  username?: string;
  avatar?: string;
};

/**
 * Shared confirmation pop-up for kicking or banning a community member.
 * It follows the app's modal behavior: portal, focus trap, Escape, backdrop
 * click, scroll lock and an inert app shell.
 */
export function CommunityMemberActionDialog({
  communityName,
  target,
  initialAction,
  onClose,
  onConfirm
}: {
  communityName: string;
  target: CommunityMemberActionTarget;
  initialAction?: CommunityMemberAction;
  onClose: () => void;
  onConfirm: (action: CommunityMemberAction, reason: string) => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();
  const reasonId = useId();
  const [action, setAction] = useState<CommunityMemberAction>(initialAction ?? "kick");
  const [reason, setReason] = useState("");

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
          "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex='0']"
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
    <div className="community-confirm" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="community-confirm-panel community-member-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="community-confirm-head">
          <div>
            <p className="eyebrow">Member management</p>
            <h2 id={titleId}>Manage {target.displayName}</h2>
            <p className="community-member-dialog-meta">
              {target.username ? `@${target.username}` : "Community member"} ·{" "}
              {communityName}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            className="community-confirm-close"
            type="button"
            aria-label="Close member management pop-up"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="community-confirm-body">
          <p className="community-confirm-copy" id={descriptionId}>
            {action === "kick"
              ? `Kick ${target.displayName} from ${communityName}? They cannot rejoin for ${communityKickRejoinCooldownDays} days.`
              : `Ban ${target.displayName} from ${communityName}? They will no longer see the community or any of its posts.`}
          </p>

          <div
            className="community-action-options"
            role="radiogroup"
            aria-label="Choose what to do with this member"
          >
            <label
              className={`community-action-option${action === "kick" ? " is-selected" : ""}`}
            >
              <input
                type="radio"
                name={`member-action-${titleId}`}
                value="kick"
                checked={action === "kick"}
                onChange={() => setAction("kick")}
              />
              <span>
                <strong>Kick</strong>
                <small>
                  Remove them from the community. They can join again after{" "}
                  {communityKickRejoinCooldownDays} days.
                </small>
              </span>
            </label>
            <label
              className={`community-action-option${action === "ban" ? " is-selected" : ""}`}
            >
              <input
                type="radio"
                name={`member-action-${titleId}`}
                value="ban"
                checked={action === "ban"}
                onChange={() => setAction("ban")}
              />
              <span>
                <strong>Ban</strong>
                <small>
                  Block them from seeing the community, joining, posting, or interacting.
                </small>
              </span>
            </label>
          </div>

          <div className="community-action-reason">
            <label htmlFor={reasonId}>Reason (optional)</label>
            <textarea
              id={reasonId}
              value={reason}
              maxLength={maxCommunityModerationReasonLength}
              rows={3}
              placeholder="Tell the team why this member is being removed."
              aria-describedby={`${reasonId}-hint`}
              onChange={(event) => setReason(event.target.value)}
            />
            <p className="community-field-hint" id={`${reasonId}-hint`}>
              Kick times and reasons are saved in the audit log under Kick
              history. Ban reasons show in the Banned people list and the audit
              log. {reason.length}/{maxCommunityModerationReasonLength} characters.
            </p>
          </div>
        </div>

        <div className="community-confirm-actions">
          <button
            className={`community-member-action-confirm${action === "ban" ? " is-ban" : ""}`}
            type="button"
            onClick={() => onConfirm(action, reason.trim())}
          >
            {action === "kick" ? "Confirm kick" : "Confirm ban"}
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
