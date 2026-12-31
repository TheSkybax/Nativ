"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useFollow } from "@/components/follow-provider";
import {
  PeopleDialog,
  PersonAvatar,
  PersonName
} from "@/components/people-dialog";
import { usePostLikes } from "@/components/post-likes-provider";
import { SignInGateDialog } from "@/components/sign-in-gate-dialog";
import { useResolvedProfileNameColor } from "@/components/viewer-badge-provider";
import { useTouchLongPress } from "@/components/use-touch-long-press";
import { getDemoPersonProfileHref } from "@/lib/demo-people";
import { getProfileNameColorClassName, profileNameColorStyles } from "@/lib/personalization";
import {
  isOwnLikeTarget,
  sortLikersByRelevance,
  type LikeAccount
} from "@/lib/post-likes";

const PREVIEW_LIMIT = 5;
// Do not show the preview while the pointer crosses the feed. It opens only
// after the pointer rests on the like control.
const HOVER_INTENT_DELAY_MS = 1000;

type LikeTargetKind = "post" | "comment";

/**
 * Shared like button for posts and comments: toggle, count, hover preview of
 * likers, full people list, and the sign-in gate for guests.
 */
function LikeControl({
  targetId,
  targetKind,
  authorId,
  authorName,
  likers,
  onToggle,
  disabled = false,
  disabledMessage
}: {
  targetId: string;
  targetKind: LikeTargetKind;
  authorId: string;
  /** Comment author, used to give each comment like button its own name. */
  authorName?: string;
  likers: readonly LikeAccount[];
  onToggle: () => void;
  disabled?: boolean;
  disabledMessage?: string;
}) {
  const likeTargetLabel =
    targetKind === "comment" && authorName
      ? `${authorName}'s comment`
      : `this ${targetKind}`;
  const { user } = useAuth();
  const isOwn = isOwnLikeTarget(user?.id, authorId);
  const unavailable = isOwn || disabled;
  const ownTargetLabel = targetKind === "comment" ? "your comment" : "your post";
  const ownMessage = `You can't like your own ${targetKind}.`;
  const interactionMessage =
    disabledMessage ?? "You cannot interact with this content.";
  const nameColor = useResolvedProfileNameColor();
  const { followedUserIds } = useFollow();
  const [listOpen, setListOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [likeMotion, setLikeMotion] = useState<"pop" | "sad" | null>(null);
  const likeButtonRef = useRef<HTMLButtonElement | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const touchLongPress = useTouchLongPress({
    resetKey: `${targetId}:${targetKind}:${user?.id ?? "guest"}`,
    onLongPress: openList
  });

  useEffect(() => {
    return () => {
      cancelHoverTimer();
    };
  }, [cancelHoverTimer]);

  useEffect(() => {
    setListOpen(false);
    setHoverOpen(false);
    setSignInOpen(false);
    setLikeMotion(null);
    cancelHoverTimer();
  }, [targetId, targetKind, user?.id, cancelHoverTimer]);

  const viewerId = user?.id ?? null;
  const liked = viewerId !== null && likers.some((liker) => liker.userId === viewerId);
  const likeLabel = disabled
    ? `${likers.length} ${likers.length === 1 ? "like" : "likes"} on ${likeTargetLabel}. ${interactionMessage}`
    : isOwn
      ? `${likers.length} ${likers.length === 1 ? "like" : "likes"} on ${ownTargetLabel}. ${ownMessage}`
      : `${liked ? "Unlike" : "Like"} ${likeTargetLabel}. ${likers.length} ${likers.length === 1 ? "like" : "likes"}.`;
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

  return (
    <div
      className={`like-control${hoverOpen ? " hover-open" : ""}`}
      onPointerEnter={startHoverTimer}
      onPointerLeave={hideHoverCard}
    >
      <button
        ref={likeButtonRef}
        className={`post-action like-action${liked ? " liked" : ""}${likeMotion ? ` like-${likeMotion}` : ""}`}
        type="button"
        aria-pressed={isOwn ? undefined : liked}
        aria-disabled={unavailable || undefined}
        title={isOwn ? ownMessage : disabled ? interactionMessage : undefined}
        aria-label={likeLabel}
        onClick={() => {
          if (touchLongPress.consumeSuppressedClick()) {
            return;
          }
          if (unavailable) {
            return;
          }
          if (!user) {
            hideHoverCard();
            setSignInOpen(true);
            return;
          }
          setLikeMotion(liked ? "sad" : "pop");
          onToggle();
        }}
        {...touchLongPress.pointerHandlers}
        onContextMenu={touchLongPress.handleContextMenu}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) {
            setLikeMotion(null);
          }
        }}
      >
        <span className="like-heart" aria-hidden="true">{liked ? "♥" : "♡"}</span>
        <span className="like-count">{likers.length}</span>
      </button>

      <div className="like-hover-card">
        <p className="like-hover-title">Liked by</p>
        {previewLikers.length ? (
          <ul className="like-hover-list">
            {previewLikers.map((liker) => {
              const href = getDemoPersonProfileHref(liker);
              const isViewer = liker.userId === viewerId;

              return (
                <li key={liker.userId}>
                  <PersonAvatar
                    person={liker}
                    className="like-hover-avatar"
                    href={href}
                  />
                  <span className="like-hover-person">
                    <PersonName
                      person={liker}
                      className="like-hover-name"
                      nameClassName={isViewer ? getProfileNameColorClassName(nameColor) || undefined : undefined}
                      href={href}
                      style={
                        isViewer
                          ? { color: profileNameColorStyles[nameColor] }
                          : undefined
                      }
                    />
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

      {signInOpen ? (
        <SignInGateDialog
          action={targetKind === "comment" ? "like-comment" : "like"}
          onClose={() => {
            setSignInOpen(false);
            likeButtonRef.current?.focus();
          }}
        />
      ) : null}

      {listOpen ? (
        <PeopleDialog
          title="Liked by"
          countLabel={`${likers.length} ${likers.length === 1 ? "person" : "people"}`}
          people={sortedLikers}
          viewerId={viewerId}
          viewerNameColor={profileNameColorStyles[nameColor]}
          viewerNameColorClassName={getProfileNameColorClassName(nameColor)}
          emptyMessage="No likes yet."
          onClose={closeList}
        />
      ) : null}
    </div>
  );
}

export function PostLikeControl({
  postId,
  authorId,
  disabled = false,
  disabledMessage
}: {
  postId: string;
  authorId: string;
  disabled?: boolean;
  disabledMessage?: string;
}) {
  const { getLikers, toggleLike } = usePostLikes();

  return (
    <LikeControl
      targetId={postId}
      targetKind="post"
      authorId={authorId}
      likers={getLikers(postId)}
      onToggle={() => toggleLike(postId, authorId)}
      disabled={disabled}
      disabledMessage={disabledMessage}
    />
  );
}

export function CommentLikeControl({
  commentId,
  authorId,
  authorName,
  disabled = false,
  disabledMessage
}: {
  commentId: string;
  authorId: string;
  authorName: string;
  disabled?: boolean;
  disabledMessage?: string;
}) {
  const { getCommentLikers, toggleCommentLike } = usePostLikes();

  return (
    <LikeControl
      targetId={commentId}
      targetKind="comment"
      authorId={authorId}
      authorName={authorName}
      likers={getCommentLikers(commentId)}
      onToggle={() => toggleCommentLike(commentId, authorId)}
      disabled={disabled}
      disabledMessage={disabledMessage}
    />
  );
}
