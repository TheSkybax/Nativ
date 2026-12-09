"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent
} from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/components/auth-provider";
import { useFollow } from "@/components/follow-provider";
import { usePostLikes } from "@/components/post-likes-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { VerifiedSeal } from "@/components/verified-seal";
import { profileNameColorStyles } from "@/lib/personalization";
import {
  getLikerProfileHref,
  sortLikersByRelevance,
  type LikeAccount
} from "@/lib/post-likes";

const PREVIEW_LIMIT = 5;
// Do not show the preview while the pointer crosses the feed. It opens only
// after the pointer rests on the like control.
const HOVER_INTENT_DELAY_MS = 1000;
// A touch must press and hold this long to open the full list. A normal tap
// still only likes or unlikes the post.
const TOUCH_LONG_PRESS_MS = 500;
// Let the browser finish the click that follows a touch release before the
// dialog appears under the finger.
const TOUCH_OPEN_DELAY_MS = 50;

function LikerAvatar({
  liker,
  className,
  href
}: {
  liker: LikeAccount;
  className: string;
  href: string | null;
}) {
  if (!href) {
    return (
      <span className={className} aria-hidden="true">
        {liker.avatar}
      </span>
    );
  }

  return (
    <Link
      className={`${className} like-avatar-link`}
      href={href}
      aria-label={`View ${liker.displayName}'s profile`}
    >
      {liker.avatar}
    </Link>
  );
}

function LikerName({
  liker,
  className,
  href,
  style
}: {
  liker: LikeAccount;
  className: string;
  href: string | null;
  style?: CSSProperties;
}) {
  return (
    <span className={className} style={style}>
      {href ? (
        <Link className="like-person-link" href={href}>
          {liker.displayName}
        </Link>
      ) : (
        liker.displayName
      )}
      {liker.verified ? (
        <VerifiedSeal
          className="comment-verified-seal"
          variant={liker.verificationType ?? "standard"}
        />
      ) : null}
    </span>
  );
}

export function PostLikeControl({ postId }: { postId: string }) {
  const { user } = useAuth();
  const { nameColor } = useProfileAppearance();
  const { followedUserIds } = useFollow();
  const { getLikers, toggleLike } = usePostLikes();
  const likers = getLikers(postId);
  const [listOpen, setListOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const likeButtonRef = useRef<HTMLButtonElement | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openListTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressReadyRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const cancelHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const hideHoverCard = useCallback(() => {
    cancelHoverTimer();
    setHoverOpen(false);
  }, [cancelHoverTimer]);

  const startHoverTimer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // Touch taps are not hover. Pen hover still gets the delay. Keyboard
      // users get the card at once through :focus-visible in the stylesheet.
      if (event.pointerType === "touch" || listOpen) {
        return;
      }

      cancelHoverTimer();
      hoverTimerRef.current = setTimeout(() => {
        hoverTimerRef.current = null;
        setHoverOpen(true);
      }, HOVER_INTENT_DELAY_MS);
    },
    [cancelHoverTimer, listOpen]
  );

  useEffect(() => {
    return () => {
      cancelHoverTimer();
      if (longPressTimerRef.current !== null) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (openListTimerRef.current !== null) {
        clearTimeout(openListTimerRef.current);
        openListTimerRef.current = null;
      }
    };
  }, [cancelHoverTimer]);

  useEffect(() => {
    setListOpen(false);
    setHoverOpen(false);
    cancelHoverTimer();
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (openListTimerRef.current !== null) {
      clearTimeout(openListTimerRef.current);
      openListTimerRef.current = null;
    }
    longPressReadyRef.current = false;
    touchStartRef.current = null;
    suppressClickRef.current = false;
  }, [postId, user?.id, cancelHoverTimer]);

  const viewerId = user?.id ?? null;
  const liked = viewerId !== null && likers.some((liker) => liker.userId === viewerId);
  const sortedLikers = useMemo(
    () => sortLikersByRelevance(likers, followedUserIds),
    [followedUserIds, likers]
  );
  const previewLikers = sortedLikers.slice(0, PREVIEW_LIMIT);
  const remainingCount = sortedLikers.length - previewLikers.length;

  const closeList = useCallback(() => {
    setListOpen(false);
    // The hover card is only visible with focus inside the control, so focus
    // the always-visible like button rather than its hidden + more button.
    likeButtonRef.current?.focus();
  }, []);

  function openList() {
    hideHoverCard();
    setListOpen(true);
  }

  function clearTouchPress() {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressReadyRef.current = false;
    touchStartRef.current = null;
  }

  function handleLikePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    // A new press must never inherit an old long-press guard. If the release
    // click never arrived, this clears the guard for the next tap.
    suppressClickRef.current = false;
    if (event.pointerType !== "touch") {
      return;
    }

    clearTouchPress();
    touchStartRef.current = { x: event.clientX, y: event.clientY };
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      longPressReadyRef.current = true;
    }, TOUCH_LONG_PRESS_MS);
  }

  function handleLikePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = touchStartRef.current;
    if (!start) {
      return;
    }

    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      clearTouchPress();
    }
  }

  function handleLikePointerUp() {
    if (!touchStartRef.current) {
      return;
    }

    const openFullList = longPressReadyRef.current;
    clearTouchPress();
    if (!openFullList) {
      return;
    }

    // The release still produces a click on the like button. Let that click
    // land before the dialog covers the release point.
    suppressClickRef.current = true;
    openListTimerRef.current = setTimeout(() => {
      openListTimerRef.current = null;
      openList();
    }, TOUCH_OPEN_DELAY_MS);
  }

  function handleLikeContextMenu(event: ReactMouseEvent<HTMLButtonElement>) {
    if (touchStartRef.current) {
      event.preventDefault();
    }
  }

  return (
    <div
      className={`like-control${hoverOpen ? " hover-open" : ""}`}
      onPointerEnter={startHoverTimer}
      onPointerLeave={hideHoverCard}
    >
      <button
        ref={likeButtonRef}
        className={`post-action like-action ${liked ? "liked" : ""}`}
        type="button"
        aria-pressed={liked}
        aria-label={`${liked ? "Unlike" : "Like"} this post. ${likers.length} ${likers.length === 1 ? "like" : "likes"}.`}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          toggleLike(postId);
        }}
        onPointerDown={handleLikePointerDown}
        onPointerMove={handleLikePointerMove}
        onPointerUp={handleLikePointerUp}
        onPointerCancel={clearTouchPress}
        onPointerLeave={clearTouchPress}
        onContextMenu={handleLikeContextMenu}
      >
        <span aria-hidden="true">{liked ? "♥" : "♡"}</span> {likers.length}
      </button>

      <div className="like-hover-card">
        <p className="like-hover-title">Liked by</p>
        {previewLikers.length ? (
          <ul className="like-hover-list">
            {previewLikers.map((liker) => {
              const href = getLikerProfileHref(liker, viewerId);
              const isViewer = liker.userId === viewerId;

              return (
                <li key={liker.userId}>
                  <LikerAvatar
                    liker={liker}
                    className="like-hover-avatar"
                    href={href}
                  />
                  <span className="like-hover-person">
                    <LikerName
                      liker={liker}
                      className="like-hover-name"
                      href={href}
                      style={
                        isViewer
                          ? { color: profileNameColorStyles[nameColor] }
                          : undefined
                      }
                    />
                    <span className="like-hover-username">@{liker.username}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="like-hover-empty">No likes yet.</p>
        )}

        {remainingCount > 0 ? (
          <button
            className="like-more-button"
            type="button"
            aria-haspopup="dialog"
            onClick={openList}
          >
            + {remainingCount} more
          </button>
        ) : null}
      </div>

      {listOpen ? (
        <PostLikesDialog
          likers={sortedLikers}
          viewerId={viewerId}
          viewerNameColor={profileNameColorStyles[nameColor]}
          onClose={closeList}
        />
      ) : null}
    </div>
  );
}

function PostLikesDialog({
  likers,
  viewerId,
  viewerNameColor,
  onClose
}: {
  likers: readonly LikeAccount[];
  viewerId: string | null;
  viewerNameColor: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const releaseDialog = useCallback(() => {
    // Remove inert before the parent returns focus to the like button.
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onClose();
  }, [onClose]);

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
        aria-label={`Liked by ${likers.length} ${likers.length === 1 ? "person" : "people"}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="likes-dialog-head">
          <div>
            <h3>Liked by</h3>
            <p className="likes-dialog-count">
              {likers.length} {likers.length === 1 ? "person" : "people"}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            className="likes-dialog-close"
            type="button"
            aria-label="Close likes list"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <ul className="likes-dialog-list" tabIndex={0} aria-label="People who liked this post">
          {likers.map((liker) => {
            const href = getLikerProfileHref(liker, viewerId);
            const isViewer = liker.userId === viewerId;

            return (
              <li
                key={liker.userId}
                className={`likes-dialog-row${href ? " has-profile-link" : ""}`}
              >
                <LikerAvatar
                  liker={liker}
                  className="likes-dialog-avatar"
                  href={href}
                />
                <span className="likes-dialog-person">
                  <LikerName
                    liker={liker}
                    className="likes-dialog-name"
                    href={href}
                    style={isViewer ? { color: viewerNameColor } : undefined}
                  />
                  <span className="likes-dialog-username">@{liker.username}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body
  );
}
