"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, ReactNode } from "react";
import { demoCommunities } from "@/lib/communities";
import {
  formatDailyPictureTime,
  formatMinutesAfterNotification,
  getFollowedDailyPictures,
  todayResponses,
  yesterdayPictures
} from "@/lib/daily-picture";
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
import { getImageFileError } from "@/lib/post-images";
import {
  getTagSuggestions,
  parsePostTags
} from "@/lib/post-tag-suggestions";
import { submitOnEnter } from "@/lib/enter-submit";
import { filterPostsBySearch } from "@/lib/post-search";
import {
  COMMUNITY_RECENT_SEARCHES_KEY,
  getRecentSearchTags,
  loadCommunityRecentSearches,
  parseSearchedTags,
  recordRecentSearchTags,
  type RecentSearchEntry
} from "@/lib/recent-searches";
import { hasDeletedPostInChain } from "@/lib/post-reposts";
import { getFollowingOnboardingState } from "@/lib/following-onboarding";
import { getProfileHref } from "@/lib/profile-href";
import { getExploreTopics, getTrendingTags, type ExploreTopic } from "@/lib/trending";
import { canViewPostForViewer, isInViewerFollowingFeed } from "@/lib/social-rules";
import { useAuth } from "./auth-provider";
import { AdvertisingProvider, SidebarAd, TopBannerAd } from "./banner-ad";
import { DiscoveryFeed } from "./discovery-feed";
import { EmotePicker } from "./emote-picker";
import { FeedSearch } from "./feed-search";
import { useDailyPicture } from "./daily-picture-provider";
import { useFollow } from "./follow-provider";
import { FeedEndMessage } from "./feed-end-message";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import { LinkedText } from "./linked-text";
import { PersonLink } from "./person-link";
import { useProfileAppearance } from "./profile-appearance-provider";
import { usePostMutations } from "./post-mutations-provider";
import { useRootBackdrop } from "./use-root-backdrop";
import { NativLogo } from "./nativ-logo";
import { SignInPrompt } from "./sign-in-prompt";
import { ThemeToggle } from "./theme-toggle";
import { VerifiedSeal } from "./verified-seal";

const trendingCommunities = [...demoCommunities]
  .sort((a, b) => b.members - a.members)
  .slice(0, 4);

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
          <Link href="/daily-picture">Daily Picture</Link>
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
              <Link
                className="account-settings-link"
                href="/settings"
                aria-label="Account settings"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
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
  { id: "user-3", name: "Maya H." },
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

function DiscoveryTopicsList({ topics }: { topics: readonly ExploreTopic[] }) {
  if (!topics.length) {
    return <p className="muted">No topics yet.</p>;
  }

  return (
    <div className="tag-row compact-tags">
      {topics.map((topic) => (
        <Link
          key={`${topic.postId}-${topic.label}`}
          className="tag explore-topic-link"
          href={`/post?post=${encodeURIComponent(topic.postId)}`}
        >
          {topic.label}
        </Link>
      ))}
    </div>
  );
}

function DiscoveryTrendingList({
  tags,
  onSelect
}: {
  tags: readonly string[];
  onSelect: (tag: string) => void;
}) {
  if (!tags.length) {
    return <p className="muted">No trending hashtags yet.</p>;
  }

  return (
    <div className="trend-list">
      {tags.map((tag) => (
        <button
          key={tag}
          className="trend-tag-link"
          type="button"
          onClick={() => onSelect(tag)}
        >
          #{tag}
        </button>
      ))}
    </div>
  );
}

type DiscoveryPaging = {
  hasMore: boolean;
  isLoadingInitial: boolean;
  isLoadingMore: boolean;
  loadError: string;
  onLoadMore: () => void;
  onRetry: () => void;
};

export function SocialShell({
  feed,
  mode = "following",
  discoveryPaging
}: {
  feed: FeedPost[];
  mode?: "following" | "discovery";
  discoveryPaging?: DiscoveryPaging;
}) {
  const { user: viewer } = useAuth();
  const router = useRouter();
  const { followedUserIds, isFollowing, toggleFollow } = useFollow();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const dailyPicture = useDailyPicture();
  const isDiscovery = mode === "discovery";
  const [audience, setAudience] = useState<"all" | "people" | "communities">("all");
  const [contentFilter, setContentFilter] = useState<ContentFilterSelection>("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<RecentSearchEntry[]>([]);
  const [composerText, setComposerText] = useState("");
  const [composerAudience, setComposerAudience] = useState<ComposerAudience>("everyone");
  const [composerImages, setComposerImages] = useState<ComposerImage[]>([]);
  const [composerPollOpen, setComposerPollOpen] = useState(false);
  const [composerPollOptions, setComposerPollOptions] = useState<string[]>(["", ""]);
  const [composerPollMultiple, setComposerPollMultiple] = useState(false);
  const [composerTags, setComposerTags] = useState<string[]>([]);
  const [composerTagInput, setComposerTagInput] = useState("");
  const [pendingPollFocus, setPendingPollFocus] = useState<number | null>(null);
  const [composerError, setComposerError] = useState("");
  const composerImageInput = useRef<HTMLInputElement>(null);
  const composerTextarea = useRef<HTMLTextAreaElement>(null);
  const pollOptionRefs = useRef<Array<HTMLInputElement | null>>([]);
  const headingRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  useRootBackdrop(headingRef);
  const postMutations = usePostMutations();
  const { localPosts, addPost, repostPost } = postMutations;
  // The follow graph is session-scoped demo state: seeded per account, then
  // changed by the Follow buttons and reset on sign-out.
  const activeFollowedUserIds = followedUserIds;
  const followedYesterdayPictures = getFollowedDailyPictures(
    yesterdayPictures,
    activeFollowedUserIds,
    viewer?.id
  );
  const followedTodayResponses = getFollowedDailyPictures(
    todayResponses,
    activeFollowedUserIds,
    viewer?.id
  );
  const followedDailyPreview = dailyPicture.isOpen
    ? followedTodayResponses
    : followedYesterdayPictures;
  const hasContentFilter = contentFilter !== "all";
  const hasSearchQuery = Boolean(searchQuery.trim());
  const activeFilterCount =
    (audience !== "all" ? 1 : 0) + (hasContentFilter ? 1 : 0) + (verifiedOnly ? 1 : 0);
  const pollDraftFilled = composerPollOpen && composerPollOptions.some((option) => option.trim());
  const pollDraftError = composerPollOpen ? getPollDraftError(composerPollOptions) : "";
  const pollDraftReady = pollDraftFilled && !pollDraftError;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COMMUNITY_RECENT_SEARCHES_KEY);
      const loaded = loadCommunityRecentSearches(raw);
      setRecentSearches(loaded);
      if (raw === null) {
        window.localStorage.setItem(COMMUNITY_RECENT_SEARCHES_KEY, JSON.stringify(loaded));
      }
    } catch {
      setRecentSearches(loadCommunityRecentSearches(null));
    }
  }, []);

  // A hashtag clicked outside the feeds opens Discovery with a q query.
  // Search changes update q too, so reloads and shared URLs keep the search.
  useEffect(() => {
    function syncSearchFromUrl() {
      setSearchQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    }

    syncSearchFromUrl();
    window.addEventListener("popstate", syncSearchFromUrl);
    return () => window.removeEventListener("popstate", syncSearchFromUrl);
  }, []);

  // Draft posts and reposts belong to the account that made them.
  useEffect(() => {
    setComposerText("");
    setComposerAudience("everyone");
    setComposerImages([]);
    setComposerPollOpen(false);
    setComposerPollOptions(["", ""]);
    setComposerPollMultiple(false);
    setComposerTags([]);
    setComposerTagInput("");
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

  const discoveryFeedPosts = useMemo(() => {
    return filterPostsBySearch(
      feed
        .map((post) => postMutations.resolvePost(post))
        .filter((post) => !hasDeletedPostInChain(post, postMutations.isDeleted)),
      searchQuery
    );
  }, [feed, postMutations, searchQuery]);

  // Both Discovery sidebars stay fixed while lower-ranked pages load.
  const discoveryHighlights = useMemo(
    () => (isDiscovery ? feed.slice(0, 4) : feed),
    [feed, isDiscovery]
  );
  const exploreTopics = useMemo(
    () => getExploreTopics(discoveryHighlights, 4),
    [discoveryHighlights]
  );
  const trendingTags = useMemo(
    () => getTrendingTags(discoveryHighlights, 4),
    [discoveryHighlights]
  );
  const recentSearchTags = useMemo(
    () => getRecentSearchTags(recentSearches, 5),
    [recentSearches]
  );

  const followingPosts = useMemo(() => {
    return filterPostsBySearch(
      followedFeedPosts
        .filter((post) => audience === "all" || (audience === "people" ? !post.communityId : Boolean(post.communityId)))
        .filter((post) => matchesContentFilter(contentFilter, (post.contentType ?? "text") as ContentFilter))
        .filter((post) => !verifiedOnly || post.author?.verified),
      searchQuery
    );
  }, [audience, contentFilter, followedFeedPosts, searchQuery, verifiedOnly]);
  const viewerHasOwnPosts =
    viewer !== null && followedFeedPosts.some((post) => post.authorId === viewer.id);
  const { followsAccounts, showOnboarding: showFollowingOnboarding } =
    getFollowingOnboardingState({
      viewerId: viewer?.id,
      followedUserIds: activeFollowedUserIds,
      hasOwnPosts: viewerHasOwnPosts,
      isSearching: hasSearchQuery
    });
  const filtersHidePosts = activeFilterCount > 0 && followedFeedPosts.length > 0;
  // Tag suggestions learn from what other people tagged on public posts that
  // share words with this draft, not just from a fixed keyword list. Public
  // posts count even when the viewer does not follow their author yet.
  const tagSources = useMemo(
    () => feed.filter((post) =>
      post.authorId !== viewer?.id && post.visibility === "everyone" && post.tags?.length
    ),
    [feed, viewer?.id]
  );
  const composerTagSuggestions = useMemo(() => {
    const draft = [composerText, ...composerPollOptions].filter(Boolean).join(" ");
    return draft.trim() ? getTagSuggestions(draft, 6, tagSources) : [];
  }, [composerText, composerPollOptions, tagSources]);
  const suggestionsUseSimilarPosts = composerTagSuggestions.some((suggestion) => suggestion.fromSimilarPosts);
  // The tag editor stays out of the way until the draft has something in it.
  const showComposerTags =
    Boolean(composerText.trim()) ||
    composerImages.length > 0 ||
    composerPollOpen ||
    composerTags.length > 0 ||
    Boolean(composerTagInput);

  // The file picker normally gives focus back to the input, but on some
  // systems it leaves the page unfocused. Only then put focus back, and never
  // move it away from a field the person already moved to.
  function restoreComposerFocus(inputWillDisable: boolean) {
    const active = document.activeElement;
    const focusIsUnset = !active || active === document.body;

    if (inputWillDisable) {
      // A disabled input cannot keep focus, so continue at the text box.
      if (focusIsUnset || active === composerImageInput.current) {
        composerTextarea.current?.focus();
      }
      return;
    }

    if (focusIsUnset) {
      composerImageInput.current?.focus();
    }
  }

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
      const fileError = getImageFileError(file);
      if (fileError) {
        messages.push(fileError);
        return false;
      }

      return true;
    });

    if (!accepted.length) {
      setComposerError(messages.join(" "));
      restoreComposerFocus(false);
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
    } finally {
      restoreComposerFocus(composerImages.length + accepted.length >= maxComposerImages);
    }
  }

  function addPollOption() {
    setPendingPollFocus(composerPollOptions.length);
    setComposerPollOptions((options) => [...options, ""]);
  }

  // A pasted list such as "art, technology" becomes one tag per item.
  function addComposerTags(value: string) {
    const parsed = parsePostTags(value);
    setComposerTagInput("");
    if (!parsed.length) {
      return;
    }

    setComposerTags((tags) => [...tags, ...parsed.filter((tag) => !tags.includes(tag))]);
  }

  function removeComposerTag(tag: string) {
    setComposerTags((tags) => tags.filter((current) => current !== tag));
  }

  function toggleComposerTag(tag: string) {
    if (composerTags.includes(tag)) {
      removeComposerTag(tag);
    } else {
      addComposerTags(tag);
    }
  }

  // Enter and comma add tags so Enter never jumps to the Post button. The
  // visible Add tag button does the same for touch keyboards; Backspace on an
  // empty field removes the last chip.
  function handleComposerTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addComposerTags(composerTagInput);
      return;
    }

    if (event.key === "Backspace" && !composerTagInput && composerTags.length) {
      removeComposerTag(composerTags[composerTags.length - 1]);
    }
  }

  function changeSearchQuery(next: string) {
    setSearchQuery(next);
    const url = new URL(window.location.href);
    if (next.trim()) {
      url.searchParams.set("q", next);
    } else {
      url.searchParams.delete("q");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  function rememberTags(tags: readonly string[]) {
    if (!tags.length) {
      return;
    }
    setRecentSearches((current) => {
      const next = recordRecentSearchTags(current, tags);
      try {
        window.localStorage.setItem(COMMUNITY_RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Keep the in-memory list when storage is unavailable.
      }
      return next;
    });
  }

  function rememberSearchQuery(query: string) {
    rememberTags(parseSearchedTags(query));
  }

  function selectTag(tag: string) {
    rememberTags([tag]);
    changeSearchQuery(`#${tag}`);
    searchInputRef.current?.focus();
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

    const viewerDisplayName = profileDisplayName ?? viewer.displayName;
    const tags = parsePostTags([...composerTags, composerTagInput].join(","));
    addPost({
      id: `local-${Date.now()}`,
      authorId: viewer.id,
      text,
      tags: tags.length ? tags : undefined,
      createdAt: new Date().toISOString(),
      visibility: composerAudience,
      contentType: poll ? "poll" : hasImages ? "photo" : "text",
      poll: poll ?? undefined,
      images: hasImages
        ? composerImages.map((image, index) => ({
            url: image.url,
            alt: composerImages.length === 1
              ? `Image shared by ${viewerDisplayName}`
              : `Image ${index + 1} of ${composerImages.length} shared by ${viewerDisplayName}`
          }))
        : undefined,
      author: {
        displayName: viewerDisplayName,
        username: viewer.username,
        verified: viewer.verified,
        verificationType: viewer.verificationType,
        avatar: viewer.avatar
      }
    });
    setComposerText("");
    setComposerAudience("everyone");
    setComposerImages([]);
    setComposerPollOpen(false);
    setComposerPollOptions(["", ""]);
    setComposerPollMultiple(false);
    setComposerTags([]);
    setComposerTagInput("");
    setPendingPollFocus(null);
    setComposerError("");
  }

  return (
    <AppShell>
      <main className="layout">
        <aside className="rail left-rail">
          {isDiscovery ? (
            <>
              <section className="panel discovery-mobile-highlights">
                <div className="discovery-mobile-highlight">
                  <p className="panel-label">Topics to explore</p>
                  <DiscoveryTopicsList topics={exploreTopics} />
                </div>
                <div className="discovery-mobile-highlight">
                  <p className="panel-label">Trending now</p>
                  <DiscoveryTrendingList tags={trendingTags} onSelect={selectTag} />
                </div>
              </section>
              <section className="panel trending-communities-panel">
                <p className="panel-label">Trending communities</p>
                <div className="rail-list">
                  {trendingCommunities.map((community) => (
                    <Link key={community.id} href={`/communities/${community.slug}`}>
                      {community.name}
                      <span>{community.members.toLocaleString("en-US")} members</span>
                    </Link>
                  ))}
                </div>
              </section>
              {exploreTopics.length ? (
                <section className="panel discovery-topics-panel">
                  <p className="panel-label">Topics to explore</p>
                  <DiscoveryTopicsList topics={exploreTopics} />
                </section>
              ) : null}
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
            <div ref={headingRef} className="root-backdrop-target">
              <p className="eyebrow">{isDiscovery ? "Explore" : "Your feed"}</p>
              <h2>{isDiscovery ? "Discovery" : "Following"}</h2>
            </div>
            <FeedSearch
              inputRef={searchInputRef}
              value={searchQuery}
              onChange={changeSearchQuery}
              label={`Search ${isDiscovery ? "Discovery" : "Following"} posts`}
              recentTags={isDiscovery ? recentSearchTags : undefined}
              onRecentTagSelect={selectTag}
              onSearchCommit={rememberSearchQuery}
            />
            <span className="pill soft">{isDiscovery ? "Trending" : "Chronological"}</span>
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
                    onKeyDown={(event) => submitOnEnter(event, submitPost)}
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
                {showComposerTags ? (
                  <div className="composer-tags">
                    <div className="composer-tags-head">
                      <span className="panel-label">Tags</span>
                      <small id="composer-tags-note">Optional. Tags help people find your post.</small>
                    </div>
                    <div className="composer-tag-field">
                      {composerTags.map((tag) => (
                        <span className="composer-tag-chip" key={tag}>
                          #{tag}
                          <button
                            type="button"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() => removeComposerTag(tag)}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      <input
                        value={composerTagInput}
                        onChange={(event) => setComposerTagInput(event.target.value)}
                        onKeyDown={handleComposerTagKeyDown}
                        placeholder={composerTags.length ? "Add another tag" : "Add a tag, then press Enter"}
                        aria-label="Add tags to this post"
                        aria-describedby="composer-tags-note"
                      />
                      {composerTagInput.trim() ? (
                        <button
                          className="composer-tag-add"
                          type="button"
                          onClick={() => addComposerTags(composerTagInput)}
                        >
                          Add tag
                        </button>
                      ) : null}
                    </div>
                    {composerTagSuggestions.length ? (
                      <div className="post-tag-suggestions composer-tag-suggestions" role="group" aria-label="Suggested tags">
                        {composerTagSuggestions.map(({ tag, fromSimilarPosts }) => {
                          const selected = composerTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              className={selected ? "selected" : ""}
                              aria-pressed={selected}
                              title={fromSimilarPosts ? "Other people used this tag on similar posts" : undefined}
                              onClick={() => toggleComposerTag(tag)}
                            >
                              {selected ? "✓" : "+"} #{tag}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                    {composerTagSuggestions.length ? (
                      <small className="composer-tags-source">
                        {suggestionsUseSimilarPosts
                          ? "Suggested from your words and from tags other people used on similar posts."
                          : "Suggested from words in your post."}
                      </small>
                    ) : null}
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
                      id="composer-image-input"
                      className="sr-only composer-image-input"
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={composerImages.length >= maxComposerImages}
                      onChange={addComposerImages}
                    />
                    <label
                      className="text-button composer-image-button"
                      htmlFor="composer-image-input"
                      aria-disabled={composerImages.length >= maxComposerImages || undefined}
                    >
                      <span aria-hidden="true">🖼️</span> {composerImages.length ? "Add more images" : "Add image"}
                    </label>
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
              posts={discoveryFeedPosts}
              onRepost={viewer ? repostPost : undefined}
              onTagClick={selectTag}
              isSearching={hasSearchQuery}
              viewerId={viewer?.id}
              viewerVerificationType={viewer?.verificationType ?? "standard"}
              hasMore={discoveryPaging?.hasMore ?? false}
              isLoadingInitial={discoveryPaging?.isLoadingInitial ?? false}
              isLoadingMore={discoveryPaging?.isLoadingMore ?? false}
              loadError={discoveryPaging?.loadError ?? ""}
              onLoadMore={discoveryPaging?.onLoadMore}
              onRetry={discoveryPaging?.onRetry}
            />
            ) : (
              <div className="feed-stack">
                {showFollowingOnboarding ? <FollowingOnboarding signedIn={Boolean(viewer)} /> : null}
                {followingPosts.length === 0 ? (
                  hasSearchQuery ? (
                    <div className="empty-state">No posts match your search.</div>
                  ) : filtersHidePosts ? (
                    <div className="empty-state">No posts match these filters.</div>
                  ) : followsAccounts ? (
                    <div className="empty-state following-empty-state">
                      <p className="following-empty-title">{caughtUpMessage}</p>
                    </div>
                  ) : null
                ) : (
                  <>
                    {followingPosts.map((post) => (
                      <FeedPostCard
                        key={post.id}
                        post={post}
                        relatedPosts={tagSources}
                        onRepost={viewer ? repostPost : undefined}
                        onTagClick={selectTag}
                        viewerId={viewer?.id}
                        viewerVerificationType={viewer?.verificationType ?? "standard"}
                      />
                    ))}
                    <FeedEndMessage>
                      {hasSearchQuery ? "End of search results." : caughtUpMessage}
                    </FeedEndMessage>
                  </>
                )}
              </div>
            )}
        </section>

        <aside className="rail right-rail">
          {isDiscovery ? (
            <>
              <section className="panel discovery-people-panel">
                <p className="panel-label">People to follow</p>
                <div className="rail-list people-list">
                  {peopleToFollow.map((person) => {
                    const following = isFollowing(person.id);
                    return (
                      <div key={person.id}>
                        <Link className="rail-person-name" href={getProfileHref(person.id)}><strong>{person.name}</strong></Link>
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
              <section className="panel discovery-trending-panel">
                <p className="panel-label">Trending now</p>
                <DiscoveryTrendingList tags={trendingTags} onSelect={selectTag} />
              </section>
              <SidebarAd placement="discovery-right" />
            </>
          ) : (
            <>
              <section className="panel daily-picture-teaser">
                <p className="panel-label">Daily Picture</p>
                {dailyPicture.ready ? (
                  <>
                    <Link className="daily-picture-teaser-link" href="/daily-picture">
                      <h3>
                        {dailyPicture.isOpen
                          ? dailyPicture.todayPost
                            ? "Today's picture is in."
                            : "It's time for today's picture."
                          : `Today's picture opens at ${formatDailyPictureTime(dailyPicture.opensAt)}.`}
                      </h3>
                    </Link>
                    <p className="muted">
                      {dailyPicture.isOpen
                        ? dailyPicture.todayPost
                          ? followedTodayResponses.length
                            ? "See how people you follow responded."
                            : "A new time is picked tomorrow."
                          : viewer
                            ? "Take a picture from wherever you are."
                            : "Sign in to take today's picture."
                        : followedYesterdayPictures.length
                          ? `${followedYesterdayPictures.length} ${followedYesterdayPictures.length === 1 ? "person you follow shared" : "people you follow shared"} yesterday.`
                          : "See yesterday's pictures while you wait."}
                    </p>
                    {followedDailyPreview.length ? (
                      <>
                        <ul
                          className="daily-picture-teaser-list"
                          aria-label={
                            dailyPicture.isOpen
                              ? "Captions from people you follow today"
                              : "Captions from people you follow yesterday"
                          }
                        >
                          {followedDailyPreview.slice(0, 2).map((picture) => (
                            <li key={picture.id}>
                              <strong><PersonLink userId={picture.userId}>{picture.displayName}</PersonLink></strong>
                              <span><LinkedText text={picture.caption} /></span>
                              <small className="daily-picture-teaser-time">
                                Posted {formatMinutesAfterNotification(picture.minutesAfterNotification)} after the notification.
                              </small>
                            </li>
                          ))}
                        </ul>
                        {followedDailyPreview.length > 2 ? (
                          <p className="daily-picture-teaser-more">
                            +{followedDailyPreview.length - 2} more
                          </p>
                        ) : null}
                        {dailyPicture.isOpen && !dailyPicture.todayPost ? (
                          <p className="daily-picture-teaser-hint">
                            Their photos stay hidden until you post yours.
                          </p>
                        ) : null}
                      </>
                    ) : dailyPicture.isOpen && viewer ? (
                      <p className="daily-picture-teaser-hint">
                        Follow people to see their captions here.
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="muted">Finding today&apos;s time...</p>
                )}
                <Link className="text-button daily-picture-teaser-action" href="/daily-picture">
                  {dailyPicture.ready && dailyPicture.isOpen
                    ? dailyPicture.todayPost
                      ? "See today's pictures →"
                      : "Take today's picture →"
                    : "See yesterday's pictures →"}
                </Link>
              </section>
              <SidebarAd placement="following-right" />
            </>
          )}
        </aside>
      </main>
    </AppShell>
  );
}
