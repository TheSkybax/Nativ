"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ProfileAvatar } from "@/components/profile-avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import {
  getDemoPersonProfileHref,
  type DemoPerson
} from "@/lib/demo-people";
import { applyFounderGrantToActor } from "@/lib/founder-admin";
import { useFounderGrantIds } from "./use-founder-grants";

export function PersonAvatar({
  person,
  className,
  href
}: {
  person: DemoPerson;
  className: string;
  href: string | null;
}) {
  if (!href) {
    return (
      <ProfileAvatar
        className={className}
        userId={person.userId}
        fallback={person.avatar}
        ariaHidden
      />
    );
  }

  return (
    <Link
      className="like-avatar-link"
      href={href}
      aria-label={`View ${person.displayName}'s profile`}
    >
      <ProfileAvatar
        className={className}
        userId={person.userId}
        fallback={person.avatar}
      />
    </Link>
  );
}

export function PersonName({
  person,
  className,
  nameClassName,
  href,
  style
}: {
  person: DemoPerson;
  className: string;
  nameClassName?: string;
  href: string | null;
  style?: CSSProperties;
}) {
  const founderGrantIds = useFounderGrantIds();
  const effectivePerson = applyFounderGrantToActor(
    person,
    person.userId,
    founderGrantIds
  );

  return (
    <span className={className} style={style}>
      {href ? (
        <Link className={nameClassName ? `like-person-link ${nameClassName}` : "like-person-link"} href={href}>
          {person.displayName}
        </Link>
      ) : nameClassName ? (
        <span className={nameClassName}>{person.displayName}</span>
      ) : (
        person.displayName
      )}
      {effectivePerson.verified ? (
        <VerifiedSeal
          className="comment-verified-seal"
          variant={effectivePerson.verificationType ?? "standard"}
          userId={person.userId}
        />
      ) : null}
    </span>
  );
}

/**
 * Shared list used by post likes, followers and following. It owns the modal
 * behavior: portal, focus trap, Escape, scroll lock and the inert app shell.
 */
export function PeopleDialog({
  title,
  countLabel,
  people,
  roleById,
  viewerId,
  viewerNameColor,
  viewerNameColorClassName,
  emptyMessage,
  note,
  onClose
}: {
  title: string;
  countLabel: string;
  people: readonly DemoPerson[];
  roleById?: Readonly<Record<string, string>>;
  viewerId: string | null;
  viewerNameColor: string;
  viewerNameColorClassName?: string;
  emptyMessage: string;
  note?: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const releaseDialog = useCallback(() => {
    // Remove inert before the parent returns focus to the trigger.
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCloseRef.current();
  }, []);

  // Focus the close button once on mount. Re-running this on every parent
  // render would steal focus from a person link while the dialog is open.
  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        releaseDialog();
        return;
      }

      if (event.key === "Tab" && panelRef.current) {
        const focusable = [
          ...panelRef.current.querySelectorAll<HTMLElement>(
            "button, a[href], [tabindex='0']"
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
    <div className="likes-dialog" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="likes-dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-label={`${title}. ${countLabel}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="likes-dialog-head">
          <div>
            <h3>{title}</h3>
            <p className="likes-dialog-count">{countLabel}</p>
          </div>
          <button
            ref={closeButtonRef}
            className="likes-dialog-close"
            type="button"
            aria-label="Close list"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {people.length ? (
          <ul className="likes-dialog-list" tabIndex={0} aria-label={title}>
            {people.map((person) => {
              const href = getDemoPersonProfileHref(person);
              const isViewer = person.userId === viewerId;
              const role = roleById?.[person.userId];

              return (
                <li
                  key={person.userId}
                  className={`likes-dialog-row${href ? " has-profile-link" : ""}`}
                >
                  <PersonAvatar
                    person={person}
                    className="likes-dialog-avatar"
                    href={href}
                  />
                  <span className="likes-dialog-person">
                    <PersonName
                      person={person}
                      className="likes-dialog-name"
                      nameClassName={isViewer ? viewerNameColorClassName : undefined}
                      href={href}
                      style={isViewer ? { color: viewerNameColor } : undefined}
                    />
                    {role ? <span className="likes-dialog-role">{role}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="likes-dialog-empty">{emptyMessage}</p>
        )}

        {note ? <p className="likes-dialog-note">{note}</p> : null}
      </div>
    </div>,
    document.body
  );
}
