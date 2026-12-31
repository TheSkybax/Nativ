"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/components/auth-provider";
import { useCommunityStore } from "@/components/community-store-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { useResolvedProfileNameColor } from "@/components/viewer-badge-provider";
import { getProfileNameColorClassName, profileNameColorStyles } from "@/lib/personalization";
import {
  canModerateCommunityMember,
  getCommunityKickNotice,
  isCommunityBanned,
  isCommunityRemovedMember
} from "@/lib/community-admin";
import { getCommunityHref } from "@/lib/communities";
import {
  canDeleteCommunityPost,
  getCommunityPostVisibilityLabel,
  isCommunityMember
} from "@/lib/community-posts";
import { getPostCommunityId } from "@/lib/post-community";
import type { PostImage } from "@/lib/post-images";
import {
  applyPollVote,
  buildPostPoll,
  getFollowedPollVoters,
  getInitialPollVotes,
  getNextPollVisibleCount,
  getPollDraftError,
  getPollPercent,
  getRankedPollOptions,
  pollOptionPageSize,
  type PollAnswer,
  type PostPoll
} from "@/lib/post-poll";
import { buildPostLink, copyTextToClipboard } from "@/lib/post-links";
import {
  getPopularTagSuggestions,
  parsePostTags,
  type TagSuggestionSource
} from "@/lib/post-tag-suggestions";
import { submitOnEnter } from "@/lib/enter-submit";
import {
  canRepostPost,
  getPostAudience,
  hasDeletedPostInChain,
  hasRepostByViewer,
  type RepostContent
} from "@/lib/post-reposts";
import type { PostComment } from "@/lib/post-comments";
import { getProfileHref } from "@/lib/profile-href";
import { isHiddenFromUnverifiedViewer, isPostFromBlockedUser } from "@/lib/social-rules";
import { useCommunityMembership } from "./community-membership-provider";
import {
  CommunityMemberActionDialog,
  type CommunityMemberAction
} from "./community-member-action-dialog";
import { EmotePicker } from "./emote-picker";
import { LinkedText } from "./linked-text";
import { PersonLink } from "./person-link";
import { PollDraftEditor } from "./poll-draft-editor";
import { ProfileAvatar } from "./profile-avatar";
import { RepostComposerDialog } from "./repost-composer-dialog";
import { useFollow } from "./follow-provider";
import { useBlocks } from "./block-provider";
import { PostImageViewer } from "./post-image-viewer";
import { CommentLikeControl, PostLikeControl } from "./post-likes";
import { usePostComments } from "./post-comments-provider";
import { usePostMutations } from "./post-mutations-provider";
import { SignInGateDialog, type SignInAction } from "./sign-in-gate-dialog";
import { useTouchLongPress } from "./use-touch-long-press";
import { VerifiedSeal, type VerificationSealVariant } from "./verified-seal";

export type SponsoredPostDetails = {
  brandName: string;
  brandUrl: string;
  avatar: string;
  productName: string;
  productUrl: string;
  ctaLabel: string;
};

export type FeedPost = {
  id: string;
  authorId: string;
  text?: string;
  createdAt: string;
  visibility: string;
  isAd?: boolean;
  /** Present on sponsored posts: the brand behind the ad and what it sells. */
  ad?: SponsoredPostDetails;
  author?: {
    displayName?: string;
    username?: string;
    verified?: boolean;
    verificationType?: VerificationSealVariant;
    avatar?: string;
  };
  contentType?: "text" | "photo" | "video" | "poll";
  poll?: PostPoll;
  images?: PostImage[];
  tags?: readonly string[];
  communityId?: string;
  repostedBy?: { id: string; displayName: string; avatar: string; verified?: boolean; verificationType?: VerificationSealVariant };
  originalPost?: FeedPost;
  // Reposts reference the original post; its visibility remains authoritative.
  originalVisibility?: string;
};

function PostImageGrid({ images }: { images: readonly PostImage[] }) {
  const multiple = images.length > 1;
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closeViewer = useCallback(() => {
    setViewerIndex(null);
    triggerRef.current?.focus();
  }, []);

  return (
    <>
      <div className={`post-image-grid${multiple ? " is-multi" : ""}`}>
        {images.map((image, index) => (
          <button
            key={`${image.url.slice(-40)}-${index}`}
            className="post-image-button"
            type="button"
            aria-label={`View full size: ${image.alt ?? `image ${index + 1} of ${images.length}`}`}
            onClick={(event) => {
              triggerRef.current = event.currentTarget;
              setViewerIndex(index);
            }}
          >
            <img
              className="post-image"
              src={image.url}
              alt={image.alt ?? (multiple ? `Image ${index + 1} in post` : "Image in post")}
              loading="lazy"
            />
          </button>
        ))}
      </div>
      {viewerIndex !== null ? (
        <PostImageViewer
          images={images}
          initialIndex={viewerIndex}
          onClose={closeViewer}
        />
      ) : null}
    </>
  );
}

type PollVoterTooltip = {
  userId: string;
  name: string;
  left: number;
  top: number;
  placement: "above" | "below";
};

function PostPollBlock({
  poll,
  votes,
  selectedIndexes,
  onVote,
  readOnly = false,
  lockedMessage
}: {
  poll: PostPoll;
  votes: number[];
  selectedIndexes: number[];
  onVote: (index: number) => void;
  readOnly?: boolean;
  lockedMessage?: string;
}) {
  const { followedUserIds } = useFollow();
  const [visibleCount, setVisibleCount] = useState(pollOptionPageSize);
  const [voterTooltip, setVoterTooltip] = useState<PollVoterTooltip | null>(null);
  const voterTooltipHideTimeout = useRef<number | null>(null);
  const totalVotes = votes.reduce((total, count) => total + count, 0);
  const allVisible = visibleCount >= poll.options.length;
  const canShowMore = poll.options.length > pollOptionPageSize;
  // Weighted order puts the most popular choices first. Each entry keeps its
  // original index, so votes and selected answers stay with the right option.
  const visibleOptions = getRankedPollOptions(poll.options, votes).slice(0, visibleCount);
  const visibleOriginalIndexes = new Set(visibleOptions.map((entry) => entry.originalIndex));
  const hiddenSelectedCount = selectedIndexes.filter((index) => !visibleOriginalIndexes.has(index)).length;
  const answerCountLabel = poll.allowMultiple
    ? `${totalVotes} ${totalVotes === 1 ? "selection" : "selections"}`
    : `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`;
  const showResults = totalVotes > 0;

  function clearVoterTooltipHideTimeout() {
    if (voterTooltipHideTimeout.current !== null) {
      window.clearTimeout(voterTooltipHideTimeout.current);
      voterTooltipHideTimeout.current = null;
    }
  }

  function hideVoterTooltip() {
    clearVoterTooltipHideTimeout();
    setVoterTooltip(null);
  }

  function scheduleVoterTooltipHide() {
    clearVoterTooltipHideTimeout();
    voterTooltipHideTimeout.current = window.setTimeout(() => {
      voterTooltipHideTimeout.current = null;
      setVoterTooltip(null);
    }, 220);
  }

  useEffect(() => {
    if (!voterTooltip) {
      return;
    }

    const hide = () => hideVoterTooltip();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        hide();
      }
    }

    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearVoterTooltipHideTimeout();
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [voterTooltip]);

  function showVoterTooltip(
    element: HTMLElement,
    voter: { userId: string; displayName: string }
  ) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }

    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: "above" | "below" =
      spaceAbove >= 80 || spaceAbove >= spaceBelow ? "above" : "below";
    const halfWidth = Math.min(110, (window.innerWidth - 24) / 2);
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, 12 + halfWidth),
      window.innerWidth - 12 - halfWidth
    );

    setVoterTooltip({
      userId: voter.userId,
      name: voter.displayName,
      left,
      top: placement === "above" ? rect.top - 6 : rect.bottom + 6,
      placement
    });
  }

  function handleVote(index: number) {
    setVoterTooltip(null);
    onVote(index);
  }

  return (
    <div className="post-poll" role="group" aria-label="Poll">
      {visibleOptions.map(({ option, originalIndex }) => {
        const percent = getPollPercent(votes[originalIndex] ?? 0, totalVotes);
        const selected = selectedIndexes.includes(originalIndex);
        const { shown: shownVoters, extra: extraVoters } = getFollowedPollVoters(
          option.voters,
          followedUserIds
        );
        const voterNames = shownVoters.map((voter) => voter.displayName).join(", ");
        const voterSummary = shownVoters.length
          ? `${voterNames}${extraVoters > 0
            ? ` and ${extraVoters} ${extraVoters === 1 ? "other" : "others"} you follow`
            : ""}`
          : "";
        const ariaParts = [option.label];
        if (showResults) ariaParts.push(`${percent}%`);
        if (voterSummary) ariaParts.push(`voted by ${voterSummary}`);

        return (
          <button
            key={option.id}
            className={`post-poll-option${selected ? " is-selected" : ""}`}
            type="button"
            aria-pressed={selected}
            aria-disabled={readOnly || undefined}
            aria-label={ariaParts.join(", ")}
            onClick={() => {
              if (!readOnly) {
                handleVote(originalIndex);
              }
            }}
          >
            {showResults ? (
              <span className="post-poll-fill" style={{ width: `${percent}%` }} aria-hidden="true" />
            ) : null}
            <span className="post-poll-label">{option.label}</span>
            {showResults ? (
              <span className="post-poll-result" aria-hidden="true">
                {extraVoters > 0 ? (
                  <span
                    className="post-poll-extra"
                    title={`${extraVoters} more ${extraVoters === 1 ? "voter" : "voters"} you follow`}
                  >
                    +{extraVoters}
                  </span>
                ) : null}
                {shownVoters.length ? (
                  <span className="post-poll-voters">
                    {shownVoters.map((voter) => (
                      <span
                        key={voter.userId}
                        className="post-poll-voter"
                        onPointerEnter={(event) => {
                          if (event.pointerType !== "touch") {
                            clearVoterTooltipHideTimeout();
                            showVoterTooltip(event.currentTarget, voter);
                          }
                        }}
                        onPointerLeave={scheduleVoterTooltipHide}
                        onPointerCancel={hideVoterTooltip}
                      >
                        <ProfileAvatar
                          className="post-poll-voter-avatar"
                          userId={voter.userId}
                          fallback={voter.avatar}
                        />
                      </span>
                    ))}
                  </span>
                ) : null}
                {showResults ? <span className="post-poll-percent">{percent}%</span> : null}
              </span>
            ) : null}
          </button>
        );
      })}
      <p className="post-poll-meta">
        {readOnly
          ? lockedMessage ?? "Voting is only for community members."
          : selectedIndexes.length === 0
            ? poll.allowMultiple
              ? "Choose one or more answers"
              : "Choose one answer"
            : `${answerCountLabel} · ${poll.allowMultiple ? "choose any answers" : "select another answer to change it, or yours again to remove it"}`}
      </p>
      {hiddenSelectedCount > 0 ? (
        <p className="post-poll-note">
          {hiddenSelectedCount === 1
            ? "Your selected answer is hidden."
            : `${hiddenSelectedCount} of your selected answers are hidden.`}{" "}
          Show more options to change {hiddenSelectedCount === 1 ? "it" : "them"}.
        </p>
      ) : null}
      {canShowMore ? (
        <button
          className="post-poll-more"
          type="button"
          aria-expanded={allVisible}
          onClick={() => setVisibleCount(
            allVisible ? pollOptionPageSize : getNextPollVisibleCount(visibleCount, poll.options.length)
          )}
        >
          {allVisible ? "Collapse poll" : "Show more options"}
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={allVisible ? "m3 10 5-5 5 5" : "m3 6 5 5 5-5"} />
          </svg>
        </button>
      ) : null}
      {voterTooltip
        ? createPortal(
            <span
              className="post-poll-voter-tooltip"
              data-placement={voterTooltip.placement}
              style={{ left: voterTooltip.left, top: voterTooltip.top }}
              onPointerEnter={clearVoterTooltipHideTimeout}
              onPointerLeave={scheduleVoterTooltipHide}
            >
              <PersonLink userId={voterTooltip.userId}>{voterTooltip.name}</PersonLink>
            </span>,
            document.body
          )
        : null}
    </div>
  );
}

const visibilityLabels: Record<string, string> = {
  everyone: "Everyone",
  "verified-only": "Verified only",
  followers: "Followers only",
  "verified-followers": "Verified AND Following",
  private: "Only me"
};

function PostCopyLinkButton({ postId }: { postId: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function copyPostLink() {
    const copied = await copyTextToClipboard(buildPostLink(postId, window.location.href));
    setStatus(copied ? "copied" : "failed");

    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setStatus("idle");
    }, 2000);
  }

  return (
    <>
      <button
        className={`post-action ${status === "copied" ? "active" : ""}`}
        type="button"
        title="Copy link to this post"
        onClick={copyPostLink}
      >
        {status === "copied" ? "✓ Link copied" : status === "failed" ? "Copy failed" : "🔗 Copy link"}
      </button>
      <span className="sr-only" role="status">
        {status === "copied"
          ? "Link copied to clipboard."
          : status === "failed"
            ? "Could not copy the link."
            : ""}
      </span>
    </>
  );
}

function fitTextareaHeight(input: HTMLTextAreaElement) {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
}

function CommentItem({
  comment,
  interactionsLocked = false
}: {
  comment: PostComment;
  interactionsLocked?: boolean;
}) {
  const { user } = useAuth();
  const { displayName: profileDisplayName, getHeaderThemeForUser } = useProfileAppearance();
  const nameColor = useResolvedProfileNameColor();
  const { updateComment, deleteComment } = usePostComments();
  const viewerId = user?.id;
  const viewerDisplayName = user
    ? profileDisplayName ?? user.displayName ?? "You"
    : null;
  const commentAuthorName =
    comment.userId === viewerId && viewerDisplayName
      ? viewerDisplayName
      : comment.displayName;
  const isOwn = Boolean(user && comment.userId === user.id);
  // The author's header color gives their comment a muted background.
  const commentTheme = getHeaderThemeForUser(comment.userId);
  const commentNameColorClassName = comment.userId === viewerId ? getProfileNameColorClassName(nameColor) : "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const editInputRef = useRef<HTMLTextAreaElement | null>(null);
  const editButtonRef = useRef<HTMLButtonElement | null>(null);
  const deleteButtonRef = useRef<HTMLButtonElement | null>(null);
  const itemRef = useRef<HTMLDivElement | null>(null);
  const focusEditAfterEditRef = useRef(false);
  const focusDeleteAfterCancelRef = useRef(false);

  useEffect(() => {
    if (!editing) return;
    const input = editInputRef.current;
    if (!input) return;

    fitTextareaHeight(input);

    let lastWidth = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (input.clientWidth === lastWidth) return;
      lastWidth = input.clientWidth;
      fitTextareaHeight(input);
    });
    observer.observe(input);

    return () => observer.disconnect();
  }, [draft, editing]);

  useEffect(() => {
    if (editing) {
      editInputRef.current?.focus();
    }
  }, [editing]);

  useEffect(() => {
    if (!editing && focusEditAfterEditRef.current) {
      focusEditAfterEditRef.current = false;
      editButtonRef.current?.focus();
    }
  }, [editing]);

  useEffect(() => {
    if (!confirmingDelete && focusDeleteAfterCancelRef.current) {
      focusDeleteAfterCancelRef.current = false;
      deleteButtonRef.current?.focus();
    }
  }, [confirmingDelete]);

  useEffect(() => {
    if (interactionsLocked) {
      setEditing(false);
      setConfirmingDelete(false);
    }
  }, [interactionsLocked]);

  function startEditing() {
    if (interactionsLocked) return;
    setDraft(comment.text);
    setConfirmingDelete(false);
    setEditing(true);
  }

  function cancelEditing() {
    setDraft(comment.text);
    focusEditAfterEditRef.current = true;
    setEditing(false);
  }

  function saveEdit() {
    const nextText = draft.trim();
    if (!nextText || interactionsLocked) return;
    updateComment(comment.id, nextText);
    focusEditAfterEditRef.current = true;
    setEditing(false);
  }

  function cancelDelete() {
    focusDeleteAfterCancelRef.current = true;
    setConfirmingDelete(false);
  }

  function confirmDelete() {
    if (interactionsLocked) return;
    const section = itemRef.current?.closest(".comments-section");
    const fallback =
      section?.querySelector<HTMLElement>(".comment-box textarea") ??
      itemRef.current?.parentElement ??
      null;

    deleteComment(comment.id);
    setConfirmingDelete(false);
    setEditing(false);
    window.requestAnimationFrame(() => fallback?.focus());
  }

  return (
    <div ref={itemRef} className="comment-item" data-comment-theme={commentTheme}>
      <Link href={getProfileHref(comment.userId)} className="avatar-link" aria-label={`View ${comment.displayName}'s profile`}>
        <ProfileAvatar
          className="mini-avatar"
          userId={comment.userId}
          fallback={comment.avatar}
        />
      </Link>
      <div className="comment-body">
        <span className="comment-author-line">
          <Link
            className={commentNameColorClassName ? `comment-author ${commentNameColorClassName}` : "comment-author"}
            href={getProfileHref(comment.userId)}
            style={comment.userId === viewerId ? { color: profileNameColorStyles[nameColor] } : undefined}
          >
            {commentAuthorName}
          </Link>
          {comment.verified ? (
            <VerifiedSeal className="comment-verified-seal" variant={comment.verificationType ?? "standard"} userId={comment.userId} />
          ) : null}
        </span>
        {editing && !interactionsLocked ? (
          <div className="comment-edit-form">
            <textarea
              ref={editInputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancelEditing();
                  return;
                }
                submitOnEnter(event, saveEdit);
              }}
              aria-label={`Edit your comment: ${comment.text}`}
              rows={1}
            />
            <div className="comment-edit-actions">
              <button className="text-button" type="button" onClick={saveEdit} disabled={!draft.trim()} aria-label={`Save changes to your comment: ${comment.text}`}>Save</button>
              <button className="text-button" type="button" onClick={cancelEditing} aria-label={`Cancel editing your comment: ${comment.text}`}>Cancel</button>
            </div>
          </div>
        ) : (
          <p className="comment-text"><LinkedText text={comment.text} /></p>
        )}
        {!interactionsLocked ? (
          <div className="comment-actions">
            <CommentLikeControl commentId={comment.id} authorId={comment.userId} authorName={commentAuthorName} />
            {isOwn && !editing ? (
              confirmingDelete ? (
                <span className="comment-owner-actions comment-delete-confirm">
                  <span>Delete this comment?</span>
                  <button type="button" onClick={confirmDelete} aria-label={`Confirm deleting your comment: ${comment.text}`}>Delete</button>
                  <button type="button" onClick={cancelDelete} aria-label={`Cancel deleting your comment: ${comment.text}`}>Cancel</button>
                </span>
              ) : (
                <span className="comment-owner-actions">
                  <button ref={editButtonRef} type="button" onClick={startEditing} aria-label={`Edit your comment: ${comment.text}`}>Edit</button>
                  <button ref={deleteButtonRef} type="button" onClick={() => setConfirmingDelete(true)} aria-label={`Delete your comment: ${comment.text}`}>Delete</button>
                </span>
              )
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function getDeletedPostPreview(post: {
  text?: string;
  images?: readonly unknown[];
  poll?: unknown;
}) {
  const text = (post.text ?? "").replace(/\s+/g, " ").trim();
  if (text) return text;
  if (post.images?.length) return "Photo post";
  if (post.poll) return "Poll post";
  return "Post";
}

export function FeedPostCard({
  post,
  footer,
  onRepost,
  onTagClick,
  canRepost = true,
  showCommunityBadge = false,
  viewerId,
  viewerVerificationType = "standard",
  relatedPosts,
  visibilityLabel,
  nested = false,
  allowBlockedCommunityPost = false
}: {
  post: FeedPost;
  footer?: ReactNode;
  onRepost?: (post: FeedPost, content?: RepostContent) => void;
  /** Filters the current feed by a hashtag; otherwise the tag opens Search. */
  onTagClick?: (tag: string) => void;
  canRepost?: boolean;
  /** Show the community badge on community posts, such as in Following. */
  showCommunityBadge?: boolean;
  viewerId?: string;
  viewerVerificationType?: VerificationSealVariant;
  /** Other posts in view, used to suggest tags their authors picked. */
  relatedPosts?: readonly TagSuggestionSource[];
  /** Replaces the audience label when the card shows a different audience. */
  visibilityLabel?: string;
  /** A card inside a repost: hide its own owner actions and share action. */
  nested?: boolean;
  /** The community page already applied its role-aware block rules. */
  allowBlockedCommunityPost?: boolean;
}) {
  const { user: sessionUser } = useAuth();
  const { blockedPairs } = useBlocks();
  const { communities, kickMember, banMember, logDeletedPost } = useCommunityStore();
  const { joinedIds, removeMembership } = useCommunityMembership();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const nameColor = useResolvedProfileNameColor();
  const viewerDisplayName = sessionUser
    ? profileDisplayName ?? sessionUser.displayName ?? "You"
    : null;
  const { resolvePost, isDeleted, updatePost, deletePost, localPosts } = usePostMutations();
  const { getComments, addComment } = usePostComments();
  const currentPost = resolvePost(post);
  const postFromBlockedUser = isPostFromBlockedUser(
    currentPost,
    viewerId ?? sessionUser?.id,
    blockedPairs
  );
  const comments = getComments(post.id);
  const postImages = currentPost.images ?? [];
  const [commenting, setCommenting] = useState(false);
  const [comment, setComment] = useState("");
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);
  // Poll votes stay on the card, so opening the edit form and saving again
  // does not wipe the answer the viewer already chose. Votes and the chosen
  // answers move together, which keeps fast clicks from double-counting.
  const [pollAnswer, setPollAnswer] = useState<PollAnswer>(() => ({
    votes: getInitialPollVotes(currentPost.poll),
    selected: []
  }));
  const [signInPrompt, setSignInPrompt] = useState<SignInAction | null>(null);
  const [repostComposerOpen, setRepostComposerOpen] = useState(false);
  const signInTriggerRef = useRef<HTMLButtonElement | null>(null);
  const repostButtonRef = useRef<HTMLButtonElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [managingAuthor, setManagingAuthor] = useState<{
    userId: string;
    displayName: string;
    username?: string;
    avatar?: string;
  } | null>(null);
  const [memberActionNotice, setMemberActionNotice] = useState("");
  const [draftText, setDraftText] = useState(currentPost.text ?? "");
  const [draftTags, setDraftTags] = useState((currentPost.tags ?? []).join(", "));
  const [draftVisibility, setDraftVisibility] = useState(currentPost.visibility);
  const [draftPollOpen, setDraftPollOpen] = useState(false);
  const [draftPollOptions, setDraftPollOptions] = useState<string[]>(["", ""]);
  const [draftPollMultiple, setDraftPollMultiple] = useState(false);
  const isAuthor = viewerId !== undefined && currentPost.authorId === viewerId;
  const postCommunityId = getPostCommunityId(currentPost);
  const postCommunity = postCommunityId
    ? communities.find((community) => community.id === postCommunityId)
    : undefined;
  const viewerIsCommunityMember = postCommunity
    ? isCommunityMember(postCommunity, sessionUser?.id, joinedIds)
    : false;
  const communityInteractionLocked = Boolean(postCommunityId) && !viewerIsCommunityMember;
  const communityInteractionMessage = communityInteractionLocked
    ? postCommunity && isCommunityBanned(postCommunity, sessionUser?.id)
      ? "You are banned from this community."
      : sessionUser
        ? `Join ${postCommunity?.name ?? "this community"} to like, comment, and vote on posts.`
        : "Sign in and join this community to like, comment, and vote on posts."
    : "";
  const canDeleteAsStaff = Boolean(
    postCommunity &&
      sessionUser &&
      sessionUser.id !== currentPost.authorId &&
      canDeleteCommunityPost(postCommunity, sessionUser.id, currentPost.authorId)
  );
  const canDeleteCurrentPost = isAuthor || canDeleteAsStaff;
  const canManageCurrentAuthor = Boolean(
    postCommunity &&
      sessionUser &&
      sessionUser.id !== currentPost.authorId &&
      !nested &&
      !isCommunityRemovedMember(postCommunity, currentPost.authorId) &&
      canModerateCommunityMember(postCommunity, sessionUser.id, currentPost.authorId)
  );
  const communityVisibilityLabel = postCommunity
    ? getCommunityPostVisibilityLabel(currentPost, postCommunity)
    : undefined;
  const reposted = hasRepostByViewer(localPosts, viewerId, currentPost.id);
  const repostTouchLongPress = useTouchLongPress({
    resetKey: `${currentPost.id}:${viewerId ?? "guest"}:${reposted ? "reposted" : "idle"}`,
    onLongPress: () => {
      const trigger = repostButtonRef.current;
      if (trigger && !reposted) {
        openRepostOptions(trigger);
      }
    }
  });
  const canRepostCurrent =
    canRepost && !nested && !postCommunityId && canRepostPost(currentPost, viewerId);
  const suggestedTags = getPopularTagSuggestions(draftText, 5, relatedPosts);
  const selectedDraftTags = parsePostTags(draftTags);
  const draftPollFilled = draftPollOpen && draftPollOptions.some((option) => option.trim());
  const draftPollError = draftPollOpen ? getPollDraftError(draftPollOptions) : "";
  const draftPollReady = draftPollFilled && !draftPollError;
  const hasDraftPollError = draftPollFilled && Boolean(draftPollError);
  const canSavePost =
    Boolean(draftText.trim()) || postImages.length > 0 || draftPollReady;
  const repostVisibility = getPostAudience(currentPost);
  const pollSignature = currentPost.poll
    ? `${currentPost.poll.allowMultiple ? "multi" : "single"}:${
        currentPost.poll.options.map((option) => `${option.id}:${option.label}`).join("|")
      }`
    : "";

  // Replace the local vote counts when the post gains a poll or its options change.
  useEffect(() => {
    setPollAnswer({ votes: getInitialPollVotes(currentPost.poll), selected: [] });
  }, [pollSignature]);

  // Leaving or losing access closes any open editor so the card is read-only.
  useEffect(() => {
    if (communityInteractionLocked) {
      setEditing(false);
      setConfirmingDelete(false);
    }
  }, [communityInteractionLocked]);

  // Let the comment box grow with every new line instead of scrolling. The
  // border is added because the box uses border-box sizing, so a height set
  // to scrollHeight alone would be 2px too short.
  useEffect(() => {
    const input = commentInputRef.current;
    if (!input) return;

    fitTextareaHeight(input);

    // A narrower box wraps text onto more lines, so refit when the width changes.
    let lastWidth = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (input.clientWidth === lastWidth) return;
      lastWidth = input.clientWidth;
      fitTextareaHeight(input);
    });
    observer.observe(input);

    return () => observer.disconnect();
  }, [comment, commenting]);

  // A repost cannot outlive any post in the chain it references.
  if (hasDeletedPostInChain(currentPost, isDeleted)) {
    return null;
  }

  // The original's visibility remains authoritative inside a repost.
  if (isHiddenFromUnverifiedViewer(currentPost, Boolean(sessionUser?.verified))) {
    return null;
  }

  // Blocking hides the blocked person's posts and any repost that carries them.
  if (!allowBlockedCommunityPost && postFromBlockedUser) {
    return null;
  }

  function startEditing() {
    if (communityInteractionLocked) return;
    setDraftText(currentPost.text ?? "");
    setDraftTags((currentPost.tags ?? []).join(", "));
    setDraftVisibility(currentPost.visibility);
    setDraftPollOpen(Boolean(currentPost.poll?.options.length));
    setDraftPollOptions(
      currentPost.poll?.options.length
        ? currentPost.poll.options.map((option) => option.label)
        : ["", ""]
    );
    setDraftPollMultiple(Boolean(currentPost.poll?.allowMultiple));
    setEditing(true);
    setConfirmingDelete(false);
  }

  function closePollDraft() {
    setDraftPollOpen(false);
    setDraftPollOptions(["", ""]);
    setDraftPollMultiple(false);
  }

  function getSavedPoll() {
    if (!draftPollReady) {
      return undefined;
    }

    const existing = currentPost.poll;
    const labels = draftPollOptions.map((label) => label.trim()).filter(Boolean);
    const unchanged = Boolean(
      existing &&
      draftPollMultiple === Boolean(existing.allowMultiple) &&
      labels.length === existing.options.length &&
      labels.every((label, index) => label === existing.options[index].label)
    );

    if (unchanged) {
      return existing;
    }

    return buildPostPoll(draftPollOptions, draftPollMultiple, existing) ?? undefined;
  }

  function getContentTypeAfterPoll(nextPoll: PostPoll | undefined): FeedPost["contentType"] {
    if (nextPoll) {
      return "poll";
    }
    if (currentPost.contentType === "poll") {
      return postImages.length ? "photo" : "text";
    }
    return currentPost.contentType;
  }

  function savePost() {
    if (communityInteractionLocked) return;
    const text = draftText.trim();
    if ((!text && !postImages.length && !draftPollReady) || hasDraftPollError) {
      return;
    }

    const nextPoll = getSavedPoll();
    const tags = parsePostTags(draftTags);
    updatePost(currentPost.id, {
      text,
      tags,
      visibility: draftVisibility,
      poll: nextPoll,
      contentType: getContentTypeAfterPoll(nextPoll)
    });
    setEditing(false);
  }

  function saveRepost() {
    if (communityInteractionLocked || hasDraftPollError) {
      return;
    }

    const nextPoll = getSavedPoll();
    updatePost(currentPost.id, {
      text: draftText.trim(),
      poll: nextPoll,
      contentType: getContentTypeAfterPoll(nextPoll)
    });
    setEditing(false);
  }

  function deleteCurrentPost() {
    if (postCommunity && postCommunityId && sessionUser) {
      logDeletedPost(postCommunity.slug, sessionUser.id, {
        id: currentPost.id,
        authorId: currentPost.authorId,
        preview: getDeletedPostPreview(currentPost)
      });
    }
    deletePost(currentPost.id);
  }

  function handleMemberAction(action: CommunityMemberAction, reason: string) {
    if (!postCommunity || !sessionUser || !managingAuthor) {
      return;
    }

    if (!canModerateCommunityMember(postCommunity, sessionUser.id, managingAuthor.userId)) {
      return;
    }

    const person = managingAuthor;
    removeMembership(person.userId, postCommunity.id);
    if (action === "kick") {
      kickMember(postCommunity.slug, sessionUser.id, person.userId, reason);
      setMemberActionNotice(getCommunityKickNotice(person.displayName, postCommunity.name));
    } else {
      banMember(postCommunity.slug, sessionUser.id, person.userId, reason);
      setMemberActionNotice(`${person.displayName} was banned from ${postCommunity.name}.`);
    }
    setManagingAuthor(null);
  }

  function toggleSuggestedTag(tag: string) {
    const selected = new Set(selectedDraftTags);
    if (selected.has(tag)) {
      selected.delete(tag);
    } else {
      selected.add(tag);
    }
    setDraftTags([...selected].join(", "));
  }

  // A single-choice poll moves or removes the viewer's vote; a multiple-choice
  // poll adds or removes one vote for each answer they pick.
  function voteOnPoll(index: number) {
    if (communityInteractionLocked) {
      return;
    }
    const optionCount = currentPost.poll?.options.length ?? 0;
    setPollAnswer((current) =>
      applyPollVote(current, index, Boolean(currentPost.poll?.allowMultiple), optionCount)
    );
  }

  function submitComment() {
    if (!comment.trim() || !sessionUser || communityInteractionLocked) return;
    const commenterName = viewerDisplayName ?? sessionUser.displayName ?? "You";
    const nextComment: PostComment = {
      id: `comment-${Date.now()}-${comments.length}`,
      userId: sessionUser.id,
      displayName: commenterName,
      avatar: commenterName.slice(0, 2).toUpperCase(),
      text: comment.trim(),
      verified: sessionUser.verified,
      verificationType: sessionUser.verified ? sessionUser.verificationType : undefined
    };
    addComment(post.id, nextComment);
    setComment("");
  }

  // Guests stay on the page: the gate asks first, and only its own links
  // leave for the sign-in or create-account screen.
  function openSignInPrompt(action: SignInAction, trigger: HTMLButtonElement) {
    signInTriggerRef.current = trigger;
    setSignInPrompt(action);
  }

  function closeSignInPrompt() {
    setSignInPrompt(null);
    signInTriggerRef.current?.focus();
  }

  function openRepostOptions(trigger: HTMLButtonElement) {
    if (!sessionUser) {
      openSignInPrompt("repost", trigger);
      return;
    }
    if (!onRepost) {
      return;
    }
    // Keep the button as the modal's focus-return target.
    trigger.focus();
    setRepostComposerOpen(true);
  }

  function handleRepostContextMenu(event: ReactMouseEvent<HTMLButtonElement>) {
    if (reposted) {
      return;
    }
    // A touch long press opens the composer from its own timer. Do not let
    // the browser menu cover it or open the composer twice.
    if (repostTouchLongPress.handleContextMenu(event)) {
      return;
    }
    event.preventDefault();
    openRepostOptions(event.currentTarget);
  }

  function submitQuoteRepost(draft: RepostContent) {
    const originalId = currentPost.id;
    onRepost?.(currentPost, draft);
    setRepostComposerOpen(false);
    // The Repost button becomes disabled, so move focus to the new repost card.
    window.setTimeout(() => {
      const newRepost = [
        ...document.querySelectorAll<HTMLElement>("article.repost-card")
      ].find((card) => card.id.startsWith(`post-repost-${originalId}-`));
      newRepost?.focus();
    }, 0);
  }

  function renderRepostComposer() {
    if (!repostComposerOpen || !sessionUser || !onRepost) {
      return null;
    }

    return (
      <RepostComposerDialog
        post={currentPost}
        audienceLabel={visibilityLabels[repostVisibility] ?? repostVisibility}
        onClose={() => setRepostComposerOpen(false)}
        onSubmit={submitQuoteRepost}
      />
    );
  }

  function renderCommunityBadge() {
    if (!postCommunityId) {
      return null;
    }

    const communityName = postCommunity?.name ?? "Community";
    const content = (
      <>
        <span className="post-community-icon" aria-hidden="true">
          ◎
        </span>
        <span className="post-community-label">Community</span>
        <strong>{communityName}</strong>
      </>
    );

    return (
      <div className={`post-community-row${nested ? " is-nested" : ""}`}>
        {postCommunity ? (
          <Link
            className="post-community-badge"
            href={getCommunityHref(postCommunity.slug)}
            aria-label={`Community post from ${communityName}`}
          >
            {content}
          </Link>
        ) : (
          <span className="post-community-badge">
            {content}
          </span>
        )}
      </div>
    );
  }

  function renderPostMeta() {
    return (
      <>
        <div className="post-meta">
          <PostLikeControl
            postId={currentPost.id}
            authorId={currentPost.authorId}
            disabled={communityInteractionLocked}
            disabledMessage={communityInteractionMessage}
          />
          <button className={`post-action ${commenting ? "active" : ""}`} type="button" onClick={() => setCommenting((value) => !value)} aria-expanded={commenting}>💬 {comments.length}</button>
          {canRepostCurrent ? (
            <button
              ref={repostButtonRef}
              className={`post-action ${reposted ? "active" : ""}`}
              type="button"
              disabled={reposted}
              title={
                reposted
                  ? undefined
                  : "Left click to repost. Right click or long press to add text, emojis, or a poll."
              }
              onClick={(event) => {
                if (repostTouchLongPress.consumeSuppressedClick()) {
                  return;
                }
                if (!sessionUser) {
                  openSignInPrompt("repost", event.currentTarget);
                  return;
                }
                onRepost?.(currentPost);
              }}
              {...repostTouchLongPress.pointerHandlers}
              onContextMenu={handleRepostContextMenu}
            >
              {reposted ? "✓ Reposted" : "↻ Repost"}
            </button>
          ) : null}
          {!nested &&
          !currentPost.ad &&
          !(allowBlockedCommunityPost && postFromBlockedUser) ? (
            <PostCopyLinkButton postId={currentPost.id} />
          ) : null}
        </div>
        {communityInteractionLocked ? (
          <p className="post-interaction-note">{communityInteractionMessage}</p>
        ) : null}
        {memberActionNotice ? (
          <p className="post-interaction-note" role="status">
            {memberActionNotice}
          </p>
        ) : null}
        {renderRepostComposer()}
      </>
    );
  }

  function renderCommentsSection() {
    if (!commenting) {
      return null;
    }

    return (
      <div className="comments-section">
        {communityInteractionLocked ? (
          <p className="comment-locked-note">{communityInteractionMessage}</p>
        ) : sessionUser ? (
          <div className="comment-box">
            <div className="comment-input">
              <textarea
                ref={commentInputRef}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                onKeyDown={(event) => submitOnEnter(event, submitComment)}
                placeholder="Write a comment..."
                aria-label="Write a comment"
                rows={1}
              />
              <EmotePicker
                value={comment}
                onChange={setComment}
                inputRef={commentInputRef}
                label="Add emote to comment"
              />
            </div>
            <button className="text-button" type="button" onClick={submitComment}>Post</button>
          </div>
        ) : (
          <button
            className="comment-signin-note"
            type="button"
            onClick={(event) => openSignInPrompt("comment", event.currentTarget)}
          >
            Sign in to join the conversation.
          </button>
        )}
        <div className="comment-list" tabIndex={-1}>
          {comments.map((item) => (
            <CommentItem
              key={item.id}
              comment={item}
              interactionsLocked={communityInteractionLocked}
            />
          ))}
        </div>
      </div>
    );
  }

  if (currentPost.repostedBy && currentPost.originalPost) {
    return (
      <article className="post-card repost-card" id={`post-${currentPost.id}`} tabIndex={-1}>
        <div className="post-topline">
          <p className="repost-label">
            <span className="repost-icon" aria-hidden="true">↻</span>{" "}
            <PersonLink
              userId={currentPost.repostedBy.id}
              className={currentPost.repostedBy.id === viewerId ? getProfileNameColorClassName(nameColor) || undefined : undefined}
              style={currentPost.repostedBy.id === viewerId ? { color: profileNameColorStyles[nameColor] } : undefined}
            >
              {currentPost.repostedBy.id === viewerId && viewerDisplayName
                ? viewerDisplayName
                : currentPost.repostedBy.displayName}
            </PersonLink>
            {currentPost.repostedBy.id === viewerId && currentPost.repostedBy.verified ? (
              <VerifiedSeal className="post-verified-seal" variant={currentPost.repostedBy.verificationType ?? viewerVerificationType} userId={currentPost.repostedBy.id} />
            ) : null}
            {" "}{currentPost.originalPost.repostedBy ? "shared a repost" : "shared this post"}
          </p>
          <div className="post-topline-actions">
            {isAuthor && !nested ? (
              <div className="post-owner-actions post-owner-actions-top">
                {confirmingDelete ? (
                  <>
                    <span>Delete this repost?</span>
                    <button type="button" onClick={() => deletePost(currentPost.id)}>Delete</button>
                    <button type="button" onClick={() => setConfirmingDelete(false)}>Cancel</button>
                  </>
                ) : editing && !communityInteractionLocked ? null : (
                  <>
                    {!communityInteractionLocked ? (
                      <button type="button" onClick={startEditing}>Edit</button>
                    ) : null}
                    <button type="button" onClick={() => { setConfirmingDelete(true); setEditing(false); }}>Delete repost</button>
                  </>
                )}
              </div>
            ) : null}
            <span className="visibility-tag">
              {communityVisibilityLabel ?? visibilityLabels[repostVisibility] ?? repostVisibility}
            </span>
          </div>
        </div>
        {editing && !communityInteractionLocked ? (
          <div className="post-edit-form">
            <label>
              Caption
              <textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                onKeyDown={(event) => submitOnEnter(event, saveRepost)}
                rows={3}
                placeholder="Add a comment to this repost (optional)"
              />
            </label>
            <div className="post-locked-audience">
              <span>Audience</span>
              <strong>{communityVisibilityLabel ?? visibilityLabels[repostVisibility] ?? repostVisibility}</strong>
              <small>Reposts keep the audience of the original post.</small>
            </div>
            {draftPollOpen ? (
              <PollDraftEditor
                options={draftPollOptions}
                allowMultiple={draftPollMultiple}
                error={hasDraftPollError ? draftPollError : ""}
                onOptionsChange={setDraftPollOptions}
                onAllowMultipleChange={setDraftPollMultiple}
                onRemove={closePollDraft}
              />
            ) : (
              <button
                className="text-button post-edit-poll-add"
                type="button"
                onClick={() => setDraftPollOpen(true)}
              >
                <span aria-hidden="true">📊</span> Add poll
              </button>
            )}
            <div className="post-owner-actions">
              <button type="button" onClick={saveRepost} disabled={hasDraftPollError}>Save changes</button>
              <button type="button" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>
        ) : currentPost.text ? (
          <p className="post-body"><LinkedText text={currentPost.text} /></p>
        ) : null}
        {!editing && currentPost.poll ? (
          <PostPollBlock
            poll={currentPost.poll}
            votes={pollAnswer.votes}
            selectedIndexes={pollAnswer.selected}
            onVote={voteOnPoll}
            readOnly={communityInteractionLocked}
            lockedMessage={communityInteractionMessage}
          />
        ) : null}
        {postCommunityId && showCommunityBadge ? renderCommunityBadge() : null}
        <div className="repost-nested-card">
          <FeedPostCard post={currentPost.originalPost} canRepost={false} showCommunityBadge={showCommunityBadge} onTagClick={onTagClick} viewerId={viewerId} viewerVerificationType={viewerVerificationType} relatedPosts={relatedPosts} nested />
        </div>
        {renderPostMeta()}
        {renderCommentsSection()}
        {signInPrompt ? (
          <SignInGateDialog action={signInPrompt} onClose={closeSignInPrompt} />
        ) : null}
        {footer}
      </article>
    );
  }

  return (
    <article className="post-card" id={nested ? undefined : `post-${currentPost.id}`}>
      <div className="post-head">
        {currentPost.ad ? (
          <a
            className="avatar-link"
            href={currentPost.ad.brandUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Visit ${currentPost.ad.brandName}'s website (opens in a new tab)`}
          >
            <div className="avatar">{currentPost.ad.avatar}</div>
          </a>
        ) : (
          <Link href={getProfileHref(currentPost.authorId)} className="avatar-link" aria-label={`View ${currentPost.author?.displayName ?? "user"}'s profile`}>
            <ProfileAvatar
              className="avatar"
              userId={currentPost.authorId}
              fallback={currentPost.author?.avatar ?? "NA"}
            />
          </Link>
        )}
        <div className="post-identity">
          <h3>
            {currentPost.ad ? (
              <a
                className="post-author-link post-brand-link"
                href={currentPost.ad.brandUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit ${currentPost.ad.brandName}'s website (opens in a new tab)`}
              >
                {currentPost.ad.brandName}
              </a>
            ) : (
              <Link className="post-author-link" href={getProfileHref(currentPost.authorId)}>
                <span className={currentPost.authorId === viewerId ? getProfileNameColorClassName(nameColor) || undefined : undefined} style={currentPost.authorId === viewerId ? { color: profileNameColorStyles[nameColor] } : undefined}>
                  {currentPost.authorId === viewerId && viewerDisplayName
                    ? viewerDisplayName
                    : currentPost.author?.displayName ?? "Community member"}
                </span>
              </Link>
            )}
            {!currentPost.ad && currentPost.author?.verified ? (
              <VerifiedSeal className="post-verified-seal" variant={currentPost.author.verificationType ?? "standard"} userId={currentPost.authorId} />
            ) : null}
          </h3>
          <div className="post-metadata">
            <p className="post-timestamp">{new Date(currentPost.createdAt).toLocaleString(undefined, {
              month: "long",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit"
            })}</p>
            {currentPost.ad ? <span className="sponsored-tag">Sponsored</span> : null}
          </div>
        </div>
        <div className="post-topline-actions">
          {(canDeleteCurrentPost || canManageCurrentAuthor) && !nested ? (
            <div className="post-owner-actions post-owner-actions-top">
              {confirmingDelete ? (
                <>
                  <span>Delete this post?</span>
                  <button type="button" onClick={deleteCurrentPost}>Delete</button>
                  <button type="button" onClick={() => setConfirmingDelete(false)}>Cancel</button>
                </>
              ) : (
                <>
                  {isAuthor && !communityInteractionLocked ? (
                    <button type="button" onClick={startEditing} disabled={editing}>Edit</button>
                  ) : null}
                  {canManageCurrentAuthor ? (
                    <button
                      type="button"
                      onClick={() =>
                        setManagingAuthor({
                          userId: currentPost.authorId,
                          displayName: currentPost.author?.displayName ?? "Community member",
                          username: currentPost.author?.username,
                          avatar: currentPost.author?.avatar
                        })
                      }
                    >
                      Manage
                    </button>
                  ) : null}
                  {canDeleteCurrentPost ? (
                    <button type="button" onClick={() => { setConfirmingDelete(true); setEditing(false); }}>Delete</button>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
          <span className="visibility-tag">
            {
              visibilityLabel ??
              communityVisibilityLabel ??
              visibilityLabels[currentPost.visibility] ??
              currentPost.visibility
            }
          </span>
        </div>
      </div>

      {postCommunityId && showCommunityBadge ? renderCommunityBadge() : null}

      {editing && !communityInteractionLocked ? (
        <div className="post-edit-form">
          <label>
            Post
            <textarea
              value={draftText}
              onChange={(event) => setDraftText(event.target.value)}
              onKeyDown={(event) => submitOnEnter(event, savePost)}
              rows={4}
            />
          </label>
          <label>
            Suggested tags
            {suggestedTags.length ? (
              <span className="post-tag-suggestions">
                {suggestedTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={selectedDraftTags.includes(tag) ? "selected" : ""}
                    aria-pressed={selectedDraftTags.includes(tag)}
                    onClick={() => toggleSuggestedTag(tag)}
                  >
                    #{tag}
                  </button>
                ))}
              </span>
            ) : (
              <small>No popular tags match this text yet.</small>
            )}
          </label>
          <label className="post-custom-tags-label">
            Other tags (optional)
            <input
              value={draftTags}
              onChange={(event) => setDraftTags(event.target.value)}
              placeholder="Choose suggested tags above"
              aria-describedby={`post-tag-guidance-${currentPost.id}`}
            />
            <small id={`post-tag-guidance-${currentPost.id}`}>Using popular suggestions helps people find related posts.</small>
          </label>
          {postCommunityId ? (
            <div className="post-locked-audience">
              <span>Audience</span>
              <strong>{postCommunity?.name ?? "Community"}</strong>
              <small>Community posts keep the audience of their community.</small>
            </div>
          ) : (
            <label>
              Audience
              <select value={draftVisibility} onChange={(event) => setDraftVisibility(event.target.value)}>
                <option value="everyone">Everyone</option>
                <option value="verified-only" disabled={!sessionUser?.verified}>Verified only</option>
                <option value="followers">Followers only</option>
                <option value="verified-followers" disabled={!sessionUser?.verified}>Verified AND Following</option>
                <option value="private">Only me</option>
              </select>
              {!sessionUser?.verified ? <small>Verified audiences need a verified account.</small> : null}
            </label>
          )}
          {draftPollOpen ? (
            <PollDraftEditor
              options={draftPollOptions}
              allowMultiple={draftPollMultiple}
              error={hasDraftPollError ? draftPollError : ""}
              onOptionsChange={setDraftPollOptions}
              onAllowMultipleChange={setDraftPollMultiple}
              onRemove={closePollDraft}
            />
          ) : (
            <button
              className="text-button post-edit-poll-add"
              type="button"
              onClick={() => setDraftPollOpen(true)}
            >
              <span aria-hidden="true">📊</span> Add poll
            </button>
          )}
          {postImages.length ? <PostImageGrid images={postImages} /> : null}
          <div className="post-owner-actions">
            <button
              type="button"
              onClick={savePost}
              disabled={!canSavePost || hasDraftPollError}
            >
              Save changes
            </button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          {currentPost.text ? <p className="post-body"><LinkedText text={currentPost.text} /></p> : null}
          {postImages.length ? <PostImageGrid images={postImages} /> : null}
          {currentPost.poll ? (
            <PostPollBlock
              poll={currentPost.poll}
              votes={pollAnswer.votes}
              selectedIndexes={pollAnswer.selected}
              onVote={voteOnPoll}
              readOnly={communityInteractionLocked}
              lockedMessage={communityInteractionMessage}
            />
          ) : null}
          {currentPost.tags?.length ? (
            <div className="tag-row post-tags">
              {currentPost.tags.map((tag) => (
                <Link
                  key={tag}
                  className="tag post-tag-link"
                  href={`/discovery?q=${encodeURIComponent(`#${tag}`)}`}
                  onClick={(event) => {
                    if (
                      !onTagClick ||
                      event.button !== 0 ||
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey
                    ) {
                      return;
                    }
                    event.preventDefault();
                    onTagClick(tag);
                  }}
                >
                  #{tag}
                </Link>
              ))}
            </div>
          ) : null}
          {currentPost.ad ? (
            <a
              className="post-ad-link"
              href={currentPost.ad.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${currentPost.ad.productName}: ${currentPost.ad.ctaLabel} (opens in a new tab)`}
            >
              <span className="post-ad-link-copy">
                <small>From {currentPost.ad.brandName}</small>
                <strong>{currentPost.ad.productName}</strong>
              </span>
              <span className="post-ad-link-action">
                {currentPost.ad.ctaLabel} <span aria-hidden="true">↗</span>
              </span>
            </a>
          ) : null}
        </>
      )}

      {renderPostMeta()}
      {renderCommentsSection()}
      {signInPrompt ? (
        <SignInGateDialog action={signInPrompt} onClose={closeSignInPrompt} />
      ) : null}
      {managingAuthor && postCommunity && sessionUser ? (
        <CommunityMemberActionDialog
          communityName={postCommunity.name}
          target={managingAuthor}
          onClose={() => setManagingAuthor(null)}
          onConfirm={handleMemberAction}
        />
      ) : null}
      {footer}
    </article>
  );
}
