"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/components/auth-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { profileNameColorStyles } from "@/lib/personalization";
import type { PostImage } from "@/lib/post-images";
import {
  applyPollVote,
  getFollowedPollVoters,
  getInitialPollVotes,
  getNextPollVisibleCount,
  getPollPercent,
  getRankedPollOptions,
  pollOptionPageSize,
  type PollAnswer,
  type PostPoll
} from "@/lib/post-poll";
import {
  getPopularTagSuggestions,
  parsePostTags,
  type TagSuggestionSource
} from "@/lib/post-tag-suggestions";
import { isHiddenFromUnverifiedViewer } from "@/lib/social-rules";
import { EmotePicker } from "./emote-picker";
import { useFollow } from "./follow-provider";
import { PostImageViewer } from "./post-image-viewer";
import { PostLikeControl } from "./post-likes";
import { usePostMutations } from "./post-mutations-provider";
import { SignInGateDialog, type SignInAction } from "./sign-in-gate-dialog";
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
  discoveryScore?: number;
  contentType?: "text" | "photo" | "video" | "long-form" | "poll";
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
  name: string;
  left: number;
  top: number;
  placement: "above" | "below";
};

function PostPollBlock({
  poll,
  votes,
  selectedIndexes,
  onVote
}: {
  poll: PostPoll;
  votes: number[];
  selectedIndexes: number[];
  onVote: (index: number) => void;
}) {
  const { followedUserIds } = useFollow();
  const [visibleCount, setVisibleCount] = useState(pollOptionPageSize);
  const [voterTooltip, setVoterTooltip] = useState<PollVoterTooltip | null>(null);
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

  useEffect(() => {
    if (!voterTooltip) {
      return;
    }

    const hide = () => setVoterTooltip(null);
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        hide();
      }
    }

    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [voterTooltip]);

  function showVoterTooltip(element: HTMLElement, name: string) {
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
      name,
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
            aria-label={ariaParts.join(", ")}
            onClick={() => handleVote(originalIndex)}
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
                            showVoterTooltip(event.currentTarget, voter.displayName);
                          }
                        }}
                        onPointerLeave={() => setVoterTooltip(null)}
                        onPointerCancel={() => setVoterTooltip(null)}
                      >
                        {voter.avatar}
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
        {selectedIndexes.length === 0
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
              aria-hidden="true"
            >
              {voterTooltip.name}
            </span>,
            document.body
          )
        : null}
    </div>
  );
}

type MockComment = {
  id: string;
  userId: string;
  displayName: string;
  avatar: string;
  text: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
};

const visibilityLabels: Record<string, string> = {
  everyone: "Everyone",
  "verified-only": "Verified only",
  followers: "Followers only",
  "verified-followers": "Verified followers",
  private: "Only me"
};

const commentsByPost: Record<string, MockComment[]> = {
  "post-1": [
    { id: "comment-1", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "That's actually really interesting.", verified: false },
    { id: "comment-2", userId: "user-3", displayName: "Horizon", avatar: "HO", text: "I was thinking the exact same thing.", verified: true, verificationType: "standard" }
  ],
  "post-2": [
    { id: "comment-3", userId: "user-3", displayName: "Horizon", avatar: "HO", text: "That sounds like a great reset.", verified: true, verificationType: "standard" }
  ],
  "post-3": [
    { id: "comment-4", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "Clear rules make such a difference.", verified: false },
    { id: "comment-5", userId: "user-1", displayName: "Calvin M.", avatar: "CM", text: "Exactly. Trust needs something people can see.", verified: true, verificationType: "founder" }
  ],
  // Discovery posts are readable while signed out, so the first card needs a
  // thread guests can open and read without taking any action.
  "discovery-post-1": [
    { id: "comment-6", userId: "user-2", displayName: "Dragonfire", avatar: "DF", text: "The old market is such a good place to shoot.", verified: false },
    { id: "comment-7", userId: "user-3", displayName: "Horizon", avatar: "HO", text: "Six frames is a good constraint. I want to see the set.", verified: true, verificationType: "standard" }
  ]
};

export function FeedPostCard({
  post,
  footer,
  showDiscoveryScore = false,
  onRepost,
  canRepost = true,
  viewerId,
  viewerVerificationType = "standard",
  relatedPosts,
  visibilityLabel
}: {
  post: FeedPost;
  footer?: ReactNode;
  showDiscoveryScore?: boolean;
  onRepost?: (post: FeedPost) => void;
  canRepost?: boolean;
  viewerId?: string;
  viewerVerificationType?: VerificationSealVariant;
  /** Other posts in view, used to suggest tags their authors picked. */
  relatedPosts?: readonly TagSuggestionSource[];
  /** Replaces the audience label when the card shows a different audience. */
  visibilityLabel?: string;
}) {
  const { user: sessionUser } = useAuth();
  const { nameColor, displayName: profileDisplayName } = useProfileAppearance();
  const { resolvePost, isDeleted, updatePost, deletePost } = usePostMutations();
  const currentPost = resolvePost(post);
  const postImages = currentPost.images ?? [];
  const [commenting, setCommenting] = useState(false);
  const [comment, setComment] = useState("");
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const [comments, setComments] = useState<MockComment[]>(commentsByPost[post.id] ?? []);
  const [reposted, setReposted] = useState(false);
  // Poll votes stay on the card, so opening the edit form and saving again
  // does not wipe the answer the viewer already chose. Votes and the chosen
  // answers move together, which keeps fast clicks from double-counting.
  const [pollAnswer, setPollAnswer] = useState<PollAnswer>(() => ({
    votes: getInitialPollVotes(currentPost.poll),
    selected: []
  }));
  const [signInPrompt, setSignInPrompt] = useState<SignInAction | null>(null);
  const signInTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draftText, setDraftText] = useState(currentPost.text ?? "");
  const [draftTags, setDraftTags] = useState((currentPost.tags ?? []).join(", "));
  const [draftVisibility, setDraftVisibility] = useState(currentPost.visibility);
  const isAuthor = viewerId !== undefined && currentPost.authorId === viewerId;
  const suggestedTags = getPopularTagSuggestions(draftText, 5, relatedPosts);
  const selectedDraftTags = parsePostTags(draftTags);

  if (isDeleted(currentPost.id)) {
    return null;
  }

  // A repost references the original post, so it cannot outlive it: hide the
  // repost instead of leaving an empty shell where the original used to be.
  if (currentPost.originalPost && isDeleted(currentPost.originalPost.id)) {
    return null;
  }

  // The original's visibility remains authoritative inside a repost.
  if (isHiddenFromUnverifiedViewer(currentPost, Boolean(sessionUser?.verified))) {
    return null;
  }

  function startEditing() {
    setDraftText(currentPost.text ?? "");
    setDraftTags((currentPost.tags ?? []).join(", "));
    setDraftVisibility(currentPost.visibility);
    setEditing(true);
    setConfirmingDelete(false);
  }

  function savePost() {
    const text = draftText.trim();
    if (!text && !postImages.length && !currentPost.poll?.options.length) {
      return;
    }

    const tags = parsePostTags(draftTags);
    updatePost(currentPost.id, {
      text,
      tags,
      visibility: draftVisibility
    });
    setEditing(false);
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
    const optionCount = currentPost.poll?.options.length ?? 0;
    setPollAnswer((current) =>
      applyPollVote(current, index, Boolean(currentPost.poll?.allowMultiple), optionCount)
    );
  }

  function submitComment() {
    if (!comment.trim() || !sessionUser) return;
    const commenterName = profileDisplayName ?? sessionUser.displayName ?? "You";
    setComments((current) => [...current, {
      id: `comment-${Date.now()}`,
      userId: sessionUser.id,
      displayName: commenterName,
      avatar: commenterName.slice(0, 2).toUpperCase(),
      text: comment.trim(),
      verified: sessionUser.verified,
      verificationType: sessionUser.verified ? sessionUser.verificationType : undefined
    }]);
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

  if (currentPost.repostedBy && currentPost.originalPost) {
    return (
      <article className="post-card repost-card">
        <div className="post-topline">
          <p className="repost-label">
            <span className="repost-icon" aria-hidden="true">↻</span>{" "}
            <span style={currentPost.repostedBy.id === viewerId ? { color: profileNameColorStyles[nameColor] } : undefined}>
              {currentPost.repostedBy.displayName}
            </span>
            {currentPost.repostedBy.id === viewerId && currentPost.repostedBy.verified ? (
              <VerifiedSeal className="post-verified-seal" variant={currentPost.repostedBy.verificationType ?? viewerVerificationType} userId={currentPost.repostedBy.id} />
            ) : null}
            {" "}shared this post
          </p>
        {isAuthor ? (
          <div className="post-owner-actions post-owner-actions-top">
            {confirmingDelete ? (
              <>
                <span>Delete this repost?</span>
                <button type="button" onClick={() => deletePost(currentPost.id)}>Delete</button>
                <button type="button" onClick={() => setConfirmingDelete(false)}>Cancel</button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmingDelete(true)}>Delete repost</button>
            )}
          </div>
        ) : null}
        </div>
        <div className="repost-nested-card">
          <FeedPostCard post={currentPost.originalPost} showDiscoveryScore={showDiscoveryScore} onRepost={onRepost} canRepost={false} viewerId={viewerId} viewerVerificationType={viewerVerificationType} relatedPosts={relatedPosts} />
        </div>
      </article>
    );
  }

  return (
    <article className="post-card">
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
          <Link href={`/profile?user=${currentPost.authorId}`} className="avatar-link" aria-label={`View ${currentPost.author?.displayName ?? "user"}'s profile`}>
            <div className="avatar">{currentPost.author?.avatar ?? "NA"}</div>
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
              <Link className="post-author-link" href={`/profile?user=${currentPost.authorId}`}>
                <span style={currentPost.authorId === viewerId ? { color: profileNameColorStyles[nameColor] } : undefined}>
                  {currentPost.author?.displayName ?? "Community member"}
                </span>
              </Link>
            )}
            {!currentPost.ad && currentPost.author?.verified ? <VerifiedSeal className="post-verified-seal" variant={currentPost.author.verificationType ?? "standard"} userId={currentPost.authorId} /> : null}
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
          {isAuthor ? (
            <div className="post-owner-actions post-owner-actions-top">
              {confirmingDelete ? (
                <>
                  <span>Delete this post?</span>
                  <button type="button" onClick={() => deletePost(currentPost.id)}>Delete</button>
                  <button type="button" onClick={() => setConfirmingDelete(false)}>Cancel</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={startEditing} disabled={editing}>Edit</button>
                  <button type="button" onClick={() => { setConfirmingDelete(true); setEditing(false); }}>Delete</button>
                </>
              )}
            </div>
          ) : null}
          <span className="visibility-tag">
            {visibilityLabel ?? visibilityLabels[currentPost.visibility] ?? currentPost.visibility}
          </span>
        </div>
      </div>

      {editing ? (
        <div className="post-edit-form">
          <label>
            Post
            <textarea value={draftText} onChange={(event) => setDraftText(event.target.value)} rows={4} />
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
          <label>
            Audience
            <select value={draftVisibility} onChange={(event) => setDraftVisibility(event.target.value)}>
              <option value="everyone">Everyone</option>
              <option value="verified-only" disabled={!sessionUser?.verified}>Verified only</option>
              <option value="followers">Followers only</option>
              <option value="verified-followers" disabled={!sessionUser?.verified}>Verified followers</option>
              <option value="private">Only me</option>
            </select>
            {!sessionUser?.verified ? <small>Verified audiences need a verified account.</small> : null}
          </label>
          {postImages.length ? <PostImageGrid images={postImages} /> : null}
          <div className="post-owner-actions">
            <button
              type="button"
              onClick={savePost}
              disabled={!draftText.trim() && !postImages.length && !currentPost.poll?.options.length}
            >
              Save changes
            </button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          {currentPost.text ? <p className="post-body">{currentPost.text}</p> : null}
          {postImages.length ? <PostImageGrid images={postImages} /> : null}
          {currentPost.poll ? (
            <PostPollBlock
              poll={currentPost.poll}
              votes={pollAnswer.votes}
              selectedIndexes={pollAnswer.selected}
              onVote={voteOnPoll}
            />
          ) : null}
          {currentPost.tags?.length ? (
            <div className="tag-row post-tags">{currentPost.tags.map((tag) => <span className="tag" key={tag}>#{tag}</span>)}</div>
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

      {showDiscoveryScore && !currentPost.ad && currentPost.discoveryScore !== undefined ? (
        <p className="post-context">Recommended for your interests</p>
      ) : null}

      <div className="post-meta">
        <PostLikeControl postId={currentPost.id} />
        <button className={`post-action ${commenting ? "active" : ""}`} type="button" onClick={() => setCommenting((value) => !value)} aria-expanded={commenting}>💬 {comments.length}</button>
        {canRepost ? (
          <button
            className={`post-action ${reposted ? "active" : ""}`}
            type="button"
            disabled={reposted}
            onClick={(event) => {
              if (!sessionUser) {
                openSignInPrompt("repost", event.currentTarget);
                return;
              }
              setReposted(true);
              onRepost?.(currentPost);
            }}
          >
            {reposted ? "✓ Reposted" : "↻ Repost"}
          </button>
        ) : null}
      </div>
      {commenting ? (
        <div className="comments-section">
          {sessionUser ? (
            <div className="comment-box">
              <div className="comment-input">
                <input
                  ref={commentInputRef}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Write a comment..."
                  aria-label="Write a comment"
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
          <div className="comment-list">
            {comments.map((item) => (
              <div key={item.id} className="comment-item">
                <Link href={`/profile?user=${item.userId}`} className="avatar-link" aria-label={`View ${item.displayName}'s profile`}>
                  <div className="mini-avatar">{item.avatar}</div>
                </Link>
                <div>
                  <span className="comment-author-line">
                    <Link
                      className="comment-author"
                      href={`/profile?user=${item.userId}`}
                      style={item.userId === viewerId ? { color: profileNameColorStyles[nameColor] } : undefined}
                    >
                      {item.displayName}
                    </Link>
                    {item.verified ? <VerifiedSeal className="comment-verified-seal" variant={item.verificationType ?? "standard"} userId={item.userId} /> : null}
                  </span>
                  <p>{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {signInPrompt ? (
        <SignInGateDialog action={signInPrompt} onClose={closeSignInPrompt} />
      ) : null}
      {footer}
    </article>
  );
}
