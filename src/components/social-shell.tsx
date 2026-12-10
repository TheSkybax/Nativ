"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { getCurrentDailyPrompt, promptResponsePreviews } from "@/lib/daily-prompt";
import {
  contentFilterOptions,
  isContentFilterActive,
  matchesContentFilter,
  toggleContentFilter,
  type ContentFilter,
  type ContentFilterSelection
} from "@/lib/following-filters";
import { profileNameColorStyles } from "@/lib/personalization";
import { buildPostPoll, getPollDraftError, minPollOptions, maxPollOptionLength } from "@/lib/post-poll";
import { canViewPostForViewer, isInViewerFollowingFeed } from "@/lib/social-rules";
import { useAuth } from "./auth-provider";
import { AdvertisingProvider, SidebarAd, TopBannerAd } from "./banner-ad";
import { DiscoveryFeed } from "./discovery-feed";
import { EmotePicker } from "./emote-picker";
import { useFollow } from "./follow-provider";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import { useProfileAppearance } from "./profile-appearance-provider";
import { usePostMutations } from "./post-mutations-provider";
import { NativLogo } from "./nativ-logo";
import { SignInPrompt } from "./sign-in-prompt";
import { ThemeToggle } from "./theme-toggle";
import { VerifiedSeal } from "./verified-seal";

export function AppShell({
  children,
  adFree = false
}: {
  children: ReactNode;
  adFree?: boolean;
}) {
  const { nameColor, displayName: profileDisplayName } = useProfileAppearance();
  const { user: viewer, signOut } = useAuth();
  // The profile editor's shared name only applies while that person is signed
  // in; otherwise a signed-out header would keep the last account's name.
  const viewerName = viewer ? profileDisplayName ?? viewer.displayName : null;

  return (
    <AdvertisingProvider adFree={adFree}>
      <div className="app-shell">
      <header className="topbar">
        <Link className="brand-wrap" href={viewer ? "/" : "/discovery"} aria-label="Nativ home">
          <NativLogo variant="primary" />
        </Link>

        <nav className="nav" aria-label="Main navigation">
          <Link href="/">Following</Link>
          <Link href="/discovery">Discovery</Link>
          <Link href="/communities">Communities</Link>
          <Link href="/daily-prompts">Prompts</Link>
        </nav>

        <div className="header-user-controls">
          <ThemeToggle />
          {viewer ? (
            <div className="header-account">
              <Link className="user-pill user-profile-link" href="/profile">
                <span className="nav-avatar">{viewer.avatar ?? viewerName?.slice(0, 2) ?? "NA"}</span>
                <span style={{ color: profileNameColorStyles[nameColor] }}>
                  {viewerName || viewer.displayName || "Member"}
                </span>
                {viewer.verified ? (
                  <VerifiedSeal
                    className="user-profile-verified-seal"
                    variant={viewer.verificationType ?? "standard"}
                    userId={viewer.id}
                  />
                ) : null}
              </Link>
              <button className="sign-out-button" type="button" onClick={signOut}>Sign out</button>
            </div>
          ) : (
            <Link className="sign-in-link" href="/login">Sign in</Link>
          )}
        </div>
        </header>
        <TopBannerAd />
        {children}
      </div>
    </AdvertisingProvider>
  );
}

const peopleToFollow = [
  { id: "user-3", name: "Horizon" },
  { id: "user-5", name: "Studio North" },
  { id: "user-4", name: "Field Notes" }
] as const;

const caughtUpMessage = "You're all caught up!";

type ComposerAudience = "everyone" | "verified-only" | "followers";

const composerAudienceNotes: Record<ComposerAudience, string> = {
  everyone: "Anyone on Nativ can see this post.",
  "verified-only": "Only verified accounts can see this post.",
  followers: "Only people who follow you can see this post."
};

const maxComposerImageBytes = 5 * 1024 * 1024;
const maxComposerImages = 4;

type ComposerImage = { url: string; name: string };

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("The image could not be read."));
      }
    };
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });
}

function FollowingOnboarding({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="empty-state following-empty-state">
      <h3 className="following-empty-title">Follow some friends</h3>
      <p>
        {signedIn
          ? "Posts from people you follow will show up here. Go to the "
          : "Sign in to follow people. Go to the "}
        <Link href="/discovery">Discovery tab</Link>
        {" to discover accounts to follow."}
      </p>
      <div className="following-empty-actions">
        <Link className="following-empty-action" href="/discovery">Go to Discovery</Link>
        {!signedIn ? <Link className="following-empty-action following-empty-action-secondary" href="/login">Sign in</Link> : null}
      </div>
    </div>
  );
}

export function SocialShell({
  feed,
  mode = "following"
}: {
  feed: FeedPost[];
  mode?: "following" | "discovery";
}) {
  const { user: viewer } = useAuth();
  const router = useRouter();
  const { followedUserIds, isFollowing, toggleFollow } = useFollow();
  const { nameColor } = useProfileAppearance();
  const isDiscovery = mode === "discovery";
  const [audience, setAudience] = useState<"all" | "people" | "communities">("all");
  const [contentFilter, setContentFilter] = useState<ContentFilterSelection>("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [composerText, setComposerText] = useState("");
  const [composerAudience, setComposerAudience] = useState<ComposerAudience>("everyone");
  const [composerImages, setComposerImages] = useState<ComposerImage[]>([]);
  const [composerPollOpen, setComposerPollOpen] = useState(false);
  const [composerPollOptions, setComposerPollOptions] = useState<string[]>(["", ""]);
  const [composerPollMultiple, setComposerPollMultiple] = useState(false);
  const [pendingPollFocus, setPendingPollFocus] = useState<number | null>(null);
  const [composerError, setComposerError] = useState("");
  const composerImageInput = useRef<HTMLInputElement>(null);
  const composerTextarea = useRef<HTMLTextAreaElement>(null);
  const pollOptionRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [localPosts, setLocalPosts] = useState<FeedPost[]>([]);
  const postMutations = usePostMutations();
  const prompt = getCurrentDailyPrompt();
  // The follow graph is session-scoped demo state: seeded per account, then
  // changed by the Follow buttons and reset on sign-out.
  const activeFollowedUserIds = followedUserIds;
  const followedResponses = promptResponsePreviews.filter((response) => activeFollowedUserIds.has(response.userId));
  const [promptResponses, setPromptResponses] = useState(followedResponses.slice(0, 3));
  const hasContentFilter = contentFilter !== "all";
  const activeFilterCount =
    (audience !== "all" ? 1 : 0) + (hasContentFilter ? 1 : 0) + (verifiedOnly ? 1 : 0);
  const pollDraftFilled = composerPollOpen && composerPollOptions.some((option) => option.trim());
  const pollDraftError = composerPollOpen ? getPollDraftError(composerPollOptions) : "";
  const pollDraftReady = pollDraftFilled && !pollDraftError;

  useEffect(() => {
    setPromptResponses([...followedResponses].sort(() => Math.random() - 0.5).slice(0, 3));
  }, [activeFollowedUserIds, viewer?.id]);

  // Draft posts and reposts belong to the account that made them.
  useEffect(() => {
    setLocalPosts([]);
    setComposerText("");
    setComposerAudience("everyone");
    setComposerImages([]);
    setComposerPollOpen(false);
    setComposerPollOptions(["", ""]);
    setComposerPollMultiple(false);
    setPendingPollFocus(null);
    setComposerError("");
  }, [viewer?.id]);

  useEffect(() => {
    if (composerPollOpen) {
      pollOptionRefs.current[0]?.focus();
    }
  }, [composerPollOpen]);

  useEffect(() => {
    if (pendingPollFocus === null) {
      return;
    }

    pollOptionRefs.current[pendingPollFocus]?.focus();
    setPendingPollFocus(null);
  }, [pendingPollFocus]);

  // The feed candidate list: the viewer's own posts and reposts, plus posts
  // from accounts they follow. Visibility rules still run afterwards, so a
  // verified-only post stays hidden from an unverified follower.
  const followedFeedPosts = useMemo(() => {
    return [...localPosts, ...feed]
      .map((post) => postMutations.resolvePost(post))
      .filter((post) => !postMutations.isDeleted(post.id))
      .filter((post) => !post.isAd)
      .filter((post) => isInViewerFollowingFeed(post, viewer?.id, activeFollowedUserIds))
      .filter((post) => canViewPostForViewer(post, viewer, activeFollowedUserIds))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [activeFollowedUserIds, feed, localPosts, postMutations, viewer]);

  const followingPosts = useMemo(() => {
    return followedFeedPosts
      .filter((post) => audience === "all" || (audience === "people" ? !post.communityId : Boolean(post.communityId)))
      .filter((post) => matchesContentFilter(contentFilter, (post.contentType ?? "text") as ContentFilter))
      .filter((post) => !verifiedOnly || post.author?.verified);
  }, [audience, contentFilter, followedFeedPosts, verifiedOnly]);
  const followsAccounts = activeFollowedUserIds.size > 0;
  const filtersHidePosts = activeFilterCount > 0 && followedFeedPosts.length > 0;

  async function addComposerImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Clear the picker so choosing the same files again still fires a change.
    event.target.value = "";
    if (!files.length) return;

    const openSlots = maxComposerImages - composerImages.length;
    if (openSlots <= 0) {
      setComposerError(`You can add up to ${maxComposerImages} images.`);
      return;
    }

    const messages: string[] = [];
    if (files.length > openSlots) {
      messages.push(`You can add up to ${maxComposerImages} images.`);
    }

    const accepted = files.slice(0, openSlots).filter((file) => {
      if (!file.type.startsWith("image/")) {
        messages.push(`"${file.name}" is not an image.`);
        return false;
      }

      if (file.size > maxComposerImageBytes) {
        messages.push(`"${file.name}" is larger than 5 MB.`);
        return false;
      }

      return true;
    });

    if (!accepted.length) {
      setComposerError(messages.join(" "));
      return;
    }

    try {
      const added = await Promise.all(
        accepted.map(async (file) => ({ url: await readFileAsDataUrl(file), name: file.name }))
      );
      setComposerImages((images) => [...images, ...added].slice(0, maxComposerImages));
      setComposerError(messages.join(" "));
    } catch {
      setComposerError("One of those images could not be read. Try another file.");
    }
  }

  function addPollOption() {
    setPendingPollFocus(composerPollOptions.length);
    setComposerPollOptions((options) => [...options, ""]);
  }

  function submitPost() {
    const text = composerText.trim();
    const hasImages = composerImages.length > 0;
    if (!viewer) return;

    if (pollDraftFilled && pollDraftError) {
      setComposerError(pollDraftError);
      return;
    }

    const poll = pollDraftReady ? buildPostPoll(composerPollOptions, composerPollMultiple) : null;
    if (!text && !hasImages && !poll) return;

    setLocalPosts((posts) => [{
      id: `local-${Date.now()}`,
      authorId: viewer.id,
      text,
      createdAt: new Date().toISOString(),
      visibility: composerAudience,
      contentType: poll ? "poll" : hasImages ? "photo" : "text",
      poll: poll ?? undefined,
      images: hasImages
        ? composerImages.map((image, index) => ({
            url: image.url,
            alt: composerImages.length === 1
              ? `Image shared by ${viewer.displayName}`
              : `Image ${index + 1} of ${composerImages.length} shared by ${viewer.displayName}`
          }))
        : undefined,
      author: {
        displayName: viewer.displayName,
        username: viewer.username,
        verified: viewer.verified,
        verificationType: viewer.verificationType,
        avatar: viewer.avatar
      }
    }, ...posts]);
    setComposerText("");
    setComposerAudience("everyone");
    setComposerImages([]);
    setComposerPollOpen(false);
    setComposerPollOptions(["", ""]);
    setComposerPollMultiple(false);
    setPendingPollFocus(null);
    setComposerError("");
  }

  function repostPost(originalPost: FeedPost) {
    if (!viewer) return;
    setLocalPosts((posts) => {
      if (posts.some((post) => post.originalPost?.id === originalPost.id)) {
        return posts;
      }

      return [{
        id: `repost-${originalPost.id}`,
        authorId: viewer.id,
        createdAt: new Date().toISOString(),
        visibility: "everyone",
        repostedBy: {
          id: viewer.id,
          displayName: viewer.displayName ?? viewer.username ?? "You",
          avatar: viewer.avatar,
          verified: viewer.verified,
          verificationType: viewer.verificationType
        },
        originalPost
      }, ...posts];
    });
  }

  return (
    <AppShell>
      <main className="layout">
        <aside className="rail left-rail">
          {isDiscovery ? (
            <>
              <section className="panel trending-communities-panel">
                <p className="panel-label">Trending communities</p>
                <div className="rail-list">
                  <Link href="/communities">Gaming <span>+ Explore</span></Link>
                  <Link href="/communities">Photography <span>+ Explore</span></Link>
                  <Link href="/communities">Art & design <span>+ Explore</span></Link>
                  <Link href="/communities">Technology <span>+ Explore</span></Link>
                </div>
              </section>
              <section className="panel">
                <p className="panel-label">Topics to explore</p>
                <div className="tag-row compact-tags">
                  <span className="tag">Creative routines</span>
                  <span className="tag">Local groups</span>
                  <span className="tag">Open source</span>
                </div>
              </section>
              <SidebarAd placement="discovery-left" />
            </>
          ) : (
            <>
              <section className="panel following-filters-panel">
                <button
                  className="following-filters-toggle"
                  type="button"
                  aria-expanded={filtersOpen}
                  aria-controls="following-filters"
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <span className="panel-label">Following filters</span>
                  {activeFilterCount > 0 ? (
                    <span className="following-filters-count">
                      {activeFilterCount}
                      <span className="sr-only"> active {activeFilterCount === 1 ? "filter" : "filters"}</span>
                    </span>
                  ) : null}
                  <svg className="following-filters-chevron" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m3 6 5 5 5-5" />
                  </svg>
                </button>
                <div
                  className={`following-filters-collapse ${filtersOpen ? "is-open" : ""}`}
                  id="following-filters"
                  aria-hidden={!filtersOpen}
                  inert={!filtersOpen}
                >
                  <div className="following-filters-clip">
                    <div className="following-filters-body">
                      <div className="filter-list">
                        <button className={`filter-button ${audience === "all" ? "active" : ""}`} type="button" onClick={() => setAudience("all")}>Everyone</button>
                        <button className={`filter-button ${audience === "people" ? "active" : ""}`} type="button" onClick={() => setAudience("people")}>People</button>
                        <button className={`filter-button ${audience === "communities" ? "active" : ""}`} type="button" onClick={() => setAudience("communities")}>Communities</button>
                      </div>
                      <p className="panel-label filter-subheading">Content</p>
                      <div className="filter-list">
                        <button
                          className={`filter-button ${contentFilter === "all" ? "active" : ""}`}
                          type="button"
                          aria-pressed={contentFilter === "all"}
                          onClick={() => setContentFilter("all")}
                        >
                          All content
                        </button>
                        {contentFilterOptions.map((type) => {
                          const active = isContentFilterActive(contentFilter, type);

                          return (
                            <button
                              key={type}
                              className={`filter-button ${active ? "active" : ""}`}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setContentFilter((current) => toggleContentFilter(current, type))}
                            >
                              {type}
                            </button>
                          );
                        })}
                      </div>
                      <button className={`filter-button trust-filter ${verifiedOnly ? "active" : ""}`} type="button" aria-pressed={verifiedOnly} onClick={() => setVerifiedOnly((value) => !value)}>Verified only</button>
                    </div>
                  </div>
                </div>
              </section>
              <SidebarAd placement="following-left" />
            </>
          )}
        </aside>

        <section className="feed-column">
          <div className="section-header">
            <div>
              <p className="eyebrow">{isDiscovery ? "Explore" : "Your feed"}</p>
              <h2>{isDiscovery ? "Discovery" : "Following"}</h2>
            </div>
            <span className="pill soft">{isDiscovery ? "For you" : "Chronological"}</span>
          </div>

          {!isDiscovery ? (
            viewer ? (
              <section className="composer panel">
                <div className="composer-head">
                  <div className="avatar">{viewer.avatar}</div>
                  <span>Share something with your network</span>
                </div>
                <div className="composer-input">
                  <textarea
                    ref={composerTextarea}
                    aria-label="Create a post"
                    value={composerText}
                    onChange={(event) => setComposerText(event.target.value)}
                    placeholder="What is on your mind?"
                    rows={3}
                  />
                  <EmotePicker
                    value={composerText}
                    onChange={setComposerText}
                    inputRef={composerTextarea}
                  />
                </div>
                {composerImages.length ? (
                  <div className={`composer-image-grid ${composerImages.length > 1 ? "is-multi" : ""}`}>
                    {composerImages.map((image, index) => (
                      <div className="composer-image-preview" key={`${image.name}-${index}`}>
                        <img
                          src={image.url}
                          alt={`Selected image ${index + 1} of ${composerImages.length}: ${image.name}`}
                        />
                        <button
                          className="composer-image-remove"
                          type="button"
                          aria-label={`Remove image ${index + 1}: ${image.name}`}
                          onClick={() => {
                            setComposerImages((images) => images.filter((_, imageIndex) => imageIndex !== index));
                            setComposerError("");
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {composerPollOpen ? (
                  <div className="composer-poll" id="composer-poll">
                    <div className="composer-poll-head">
                      <span>Poll options</span>
                      <button
                        className="composer-poll-remove"
                        type="button"
                        onClick={() => {
                          setComposerPollOpen(false);
                          setComposerPollOptions(["", ""]);
                          setComposerPollMultiple(false);
                          setPendingPollFocus(null);
                          setComposerError("");
                        }}
                      >
                        Remove poll
                      </button>
                    </div>
                    <div className="composer-poll-options">
                      {composerPollOptions.map((option, index) => (
                        <div className="composer-poll-option" key={index}>
                          <input
                            ref={(input) => {
                              pollOptionRefs.current[index] = input;
                            }}
                            value={option}
                            maxLength={maxPollOptionLength}
                            placeholder={`Option ${index + 1}`}
                            aria-label={`Poll option ${index + 1}`}
                            onChange={(event) => {
                              const value = event.target.value;
                              setComposerPollOptions((options) =>
                                options.map((current, optionIndex) => (optionIndex === index ? value : current))
                              );
                            }}
                          />
                          {composerPollOptions.length > minPollOptions ? (
                            <button
                              className="composer-poll-option-remove"
                              type="button"
                              aria-label={`Remove poll option ${index + 1}`}
                              onClick={() => setComposerPollOptions((options) =>
                                options.filter((_, optionIndex) => optionIndex !== index)
                              )}
                            >
                              ×
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                    <div className="composer-poll-footer">
                      <button className="composer-poll-add" type="button" onClick={addPollOption}>
                        + Add option
                      </button>
                      <label className="composer-poll-multiple">
                        <input
                          type="checkbox"
                          checked={composerPollMultiple}
                          onChange={(event) => setComposerPollMultiple(event.target.checked)}
                        />
                        Allow multiple choice
                      </label>
                    </div>
                    {pollDraftFilled && pollDraftError ? <p className="composer-poll-hint">{pollDraftError}</p> : null}
                  </div>
                ) : null}
                <p className="sr-only" role="status">
                  {composerImages.length
                    ? `${composerImages.length} ${composerImages.length === 1 ? "image" : "images"} attached.`
                    : ""}
                </p>
                {composerError ? <p className="composer-error" role="alert">{composerError}</p> : null}
                <div className="composer-actions">
                  <div className="composer-tools">
                    <input
                      ref={composerImageInput}
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={addComposerImages}
                    />
                    <button
                      className="text-button composer-image-button"
                      type="button"
                      disabled={composerImages.length >= maxComposerImages}
                      onClick={() => composerImageInput.current?.click()}
                    >
                      <span aria-hidden="true">🖼️</span> {composerImages.length ? "Add more images" : "Add image"}
                    </button>
                    <button
                      className="text-button composer-tool-button"
                      type="button"
                      aria-expanded={composerPollOpen}
                      aria-controls={composerPollOpen ? "composer-poll" : undefined}
                      onClick={() => {
                        if (composerPollOpen) {
                          pollOptionRefs.current[0]?.focus();
                        } else {
                          setComposerPollOpen(true);
                        }
                      }}
                    >
                      <span aria-hidden="true">📊</span> Add poll
                    </button>
                    <label className="composer-audience">
                      <span>Audience</span>
                      <select
                        value={composerAudience}
                        aria-describedby="composer-audience-note"
                        onChange={(event) => setComposerAudience(event.target.value as ComposerAudience)}
                      >
                        <option value="everyone">Everyone</option>
                        <option value="verified-only" disabled={!viewer.verified}>Verified only</option>
                        <option value="followers">Followers only</option>
                      </select>
                    </label>
                  </div>
                  <button
                    className="primary-action"
                    type="button"
                    onClick={submitPost}
                    disabled={
                      (!composerText.trim() && composerImages.length === 0 && !pollDraftReady) ||
                      (pollDraftFilled && Boolean(pollDraftError))
                    }
                  >
                    Post
                  </button>
                </div>
                <p className="composer-audience-note" id="composer-audience-note">
                  {composerAudienceNotes[composerAudience]}
                  {!viewer.verified ? " Verified-only posts need a verified account." : ""}
                </p>
              </section>
            ) : (
              <SignInPrompt
                eyebrow="Your feed"
                title="Sign in to share a post"
                description="Reading is open to everyone. Sign in to post, comment, and repost."
                actionLabel="Sign in to post"
              />
            )
          ) : null}

          {isDiscovery ? (
            <DiscoveryFeed
              posts={feed}
              viewerId={viewer?.id}
              viewerVerificationType={viewer?.verificationType ?? "standard"}
            />
            ) : (
              <div className="feed-stack">
                {!followsAccounts ? <FollowingOnboarding signedIn={Boolean(viewer)} /> : null}
                {followingPosts.length === 0 ? (
                  followsAccounts ? (
                    filtersHidePosts ? (
                      <div className="empty-state">No posts match these filters.</div>
                    ) : (
                      <div className="empty-state following-empty-state">
                        <p className="following-empty-title">{caughtUpMessage}</p>
                      </div>
                    )
                  ) : null
                ) : (
                  <>
                    {followingPosts.map((post) => (
                      <FeedPostCard
                        key={post.id}
                        post={post}
                        onRepost={viewer ? repostPost : undefined}
                        viewerId={viewer?.id}
                        viewerVerificationType={viewer?.verificationType ?? "standard"}
                      />
                    ))}
                    <p className="feed-end-message">{caughtUpMessage}</p>
                  </>
                )}
              </div>
            )}
        </section>

        <aside className="rail right-rail">
          {isDiscovery ? (
            <>
              <section className="panel">
                <p className="panel-label">People to follow</p>
                <div className="rail-list people-list">
                  {peopleToFollow.map((person) => {
                    const following = isFollowing(person.id);
                    return (
                      <div key={person.id}>
                        <Link className="rail-person-name" href={`/profile?user=${person.id}`}><strong>{person.name}</strong></Link>
                        <button
                          className={following ? "is-following" : ""}
                          type="button"
                          aria-pressed={following}
                          aria-label={following ? `Following ${person.name}` : `Follow ${person.name}`}
                          onClick={() => {
                            if (!viewer) {
                              router.push("/login");
                              return;
                            }
                            toggleFollow(person.id);
                          }}
                        >
                          {following ? "Following" : "Follow"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="panel">
                <p className="panel-label">Trending now</p>
                <div className="trend-list"><span>#community-builders</span><span>#analog-weekend</span><span>#makers-lab</span></div>
              </section>
              <SidebarAd placement="discovery-right" />
            </>
          ) : (
            <>
              <section className="panel prompt-teaser">
                <p className="panel-label">Today&apos;s prompt</p>
                <Link className="prompt-teaser-link" href="/daily-prompts"><h3>{prompt.question}</h3></Link>
                {viewer ? (
                  <p className="muted">
                    {followedResponses.length === 0
                      ? "Follow people to see their answers here."
                      : `${followedResponses.length} people you follow have answered.`}
                  </p>
                ) : (
                  <p className="muted">Sign in to see responses from people you follow.</p>
                )}
                <div className="prompt-response-list">
                  {promptResponses.map((response) => (
                    <p key={response.userId}>
                      <strong style={response.userId === viewer?.id ? { color: profileNameColorStyles[nameColor] } : undefined}>
                        {response.displayName}
                      </strong>
                      {response.userId === viewer?.id && viewer?.verified ? (
                        <VerifiedSeal
                          className="comment-verified-seal"
                          variant={viewer.verificationType ?? "standard"}
                          userId={viewer.id}
                        />
                      ) : null}
                      : &quot;{response.text}&quot;
                    </p>
                  ))}
                </div>
                <Link className="text-button" href="/daily-prompts">Answer today&apos;s prompt →</Link>
              </section>
              <SidebarAd placement="following-right" />
            </>
          )}
        </aside>
      </main>
    </AppShell>
  );
}
