"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { profileNameColorStyles } from "@/lib/personalization";
import type { PostImage } from "@/lib/post-images";
import { getPopularTagSuggestions } from "@/lib/post-tag-suggestions";
import { isHiddenFromUnverifiedViewer } from "@/lib/social-rules";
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
  viewerVerificationType = "standard"
}: {
  post: FeedPost;
  footer?: ReactNode;
  showDiscoveryScore?: boolean;
  onRepost?: (post: FeedPost) => void;
  canRepost?: boolean;
  viewerId?: string;
  viewerVerificationType?: VerificationSealVariant;
}) {
  const { user: sessionUser } = useAuth();
  const { nameColor, displayName: profileDisplayName } = useProfileAppearance();
  const { resolvePost, isDeleted, updatePost, deletePost } = usePostMutations();
  const currentPost = resolvePost(post);
  const postImages = currentPost.images ?? [];
  const [commenting, setCommenting] = useState(false);
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState<MockComment[]>(commentsByPost[post.id] ?? []);
  const [reposted, setReposted] = useState(false);
  const [signInPrompt, setSignInPrompt] = useState<SignInAction | null>(null);
  const signInTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draftText, setDraftText] = useState(currentPost.text ?? "");
  const [draftTags, setDraftTags] = useState((currentPost.tags ?? []).join(", "));
  const [draftVisibility, setDraftVisibility] = useState(currentPost.visibility);
  const isAuthor = viewerId !== undefined && currentPost.authorId === viewerId;
  const suggestedTags = getPopularTagSuggestions(draftText);
  const selectedDraftTags = draftTags.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean);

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
    if (!text && !postImages.length) {
      return;
    }

    const tags = [...new Set(draftTags.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean))];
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
          <FeedPostCard post={currentPost.originalPost} showDiscoveryScore={showDiscoveryScore} onRepost={onRepost} canRepost={false} viewerId={viewerId} viewerVerificationType={viewerVerificationType} />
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
          <span className="visibility-tag">{visibilityLabels[currentPost.visibility] ?? currentPost.visibility}</span>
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
            <button type="button" onClick={savePost} disabled={!draftText.trim() && !postImages.length}>Save changes</button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          {currentPost.text ? <p className="post-body">{currentPost.text}</p> : null}
          {postImages.length ? <PostImageGrid images={postImages} /> : null}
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
              <input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment..." aria-label="Write a comment" />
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
