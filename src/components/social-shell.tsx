"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  formatMinutesAfterNotification,
  getFollowedDailyPictures,
  todayResponses,
  yesterdayPictures
} from "@/lib/daily-picture";
import {
  readVerifiedOnlyFilter,
  writeVerifiedOnlyFilter
} from "@/lib/feed-filter-storage";
import { isFounderAdmin } from "@/lib/founder-admin";
import { isSiteModerator } from "@/lib/site-moderation";
import { contentFilterOptions,
  isContentFilterActive,
  matchesContentFilter,
  toggleContentFilter,
  type ContentFilter,
  type ContentFilterSelection
} from "@/lib/following-filters";
import { getProfileNameColorClassName, profileNameColorStyles } from "@/lib/personalization";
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
import { isPostFromBlockedUser } from "@/lib/social-rules";
import { getExploreTopics, getTrendingTags, type ExploreTopic } from "@/lib/trending";
import { getSeededCommunityFeedPosts } from "@/lib/community-posts";
import { getFollowingFeedPosts } from "@/lib/following-feed";
import { getPostCommunityId } from "@/lib/post-community";
import { useAdFree } from "./ad-free-provider";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { AdvertisingProvider, SidebarAd, TopBannerAd } from "./banner-ad";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";
import { DiscoveryFeed } from "./discovery-feed";
import { FeedSearch } from "./feed-search";
import { useDailyPicture } from "./daily-picture-provider";
import { useFollow } from "./follow-provider";
import { FeedEndMessage } from "./feed-end-message";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import { FloatingNav } from "./floating-nav";
import { LinkedText } from "./linked-text";
import { PersonLink } from "./person-link";
import { PostComposer, type ComposerPostDraft } from "./post-composer";
import { ProfileAvatar } from "./profile-avatar";
import { useProfileAppearance } from "./profile-appearance-provider";
import { usePostMutations } from "./post-mutations-provider";
import { useResolvedProfileNameColor } from "./viewer-badge-provider";
import { useRootBackdrop } from "./use-root-backdrop";
import { NativLogo } from "./nativ-logo";
import { MailLink } from "./mail-link";
import { NotificationsButton } from "./notifications-button";
import { SignInPrompt } from "./sign-in-prompt";
import { SiteWarningBanner } from "./site-warning-banner";
import { ThemeToggle } from "./theme-toggle";
import { useSiteModeration } from "./use-site-moderation";
import { VerifiedSeal } from "./verified-seal";

export function AppShell({
  children,
  adFree = false
}: {
  children: ReactNode;
  adFree?: boolean;
}) {
  const { displayName: profileDisplayName } = useProfileAppearance();
  const nameColor = useResolvedProfileNameColor();
  const { user: viewer, signOut } = useAuth();
  const { moderatorIds, warnings } = useSiteModeration();
  const adFreeState = useAdFree();
  // The profile editor's shared name only applies while that person is signed
  // in; otherwise a signed-out header would keep the last account's name.
  const viewerName = viewer ? profileDisplayName ?? viewer.displayName : null;
  const viewerWarnings = viewer
    ? warnings.filter((warning) => warning.targetId === viewer.id)
    : [];

  return (
    <AdvertisingProvider adFree={adFree || adFreeState.isAdFree}>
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
          {viewer ? (
            <div className="header-account">
              <ThemeToggle />
              <Link className="user-pill user-profile-link" href="/profile">
                <ProfileAvatar
                  className="nav-avatar"
                  userId={viewer.id}
                  fallback={viewer.avatar ?? viewerName?.slice(0, 2) ?? "NA"}
                />
                <span className={getProfileNameColorClassName(nameColor) || undefined} style={{ color: profileNameColorStyles[nameColor] }}>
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
              <div className="header-account-actions">
                <NotificationsButton />
                <MailLink />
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
                {isFounderAdmin(viewer) ? (
                  <Link
                    className="account-settings-link founder-admin-link"
                    href="/admin"
                    aria-label="Admin"
                    title="Admin"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 10 4.1-1.6 7-5.6 7-10V6l-7-3Z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </Link>
                ) : null}
                {isSiteModerator(viewer, moderatorIds) ? (
                  <Link
                    className="account-settings-link site-moderator-link"
                    href="/moderator"
                    aria-label="Moderator"
                    title="Moderator"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 10 4.1-1.6 7-5.6 7-10V6l-7-3Z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </Link>
                ) : null}
              </div>
              <button className="sign-out-button" type="button" onClick={signOut}>Sign out</button>
            </div>
          ) : (
            <>
              <ThemeToggle />
              <Link className="sign-in-link" href="/login">Sign in</Link>
            </>
          )}
        </div>
        </header>
        <FloatingNav />
        <TopBannerAd />
        <SiteWarningBanner warnings={viewerWarnings} />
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

type FeedAudience = "all" | "people" | "communities";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function FeedFiltersPanel({
  title,
  panelId,
  panelClassName,
  open,
  onToggle,
  activeCount,
  includeAudience = false,
  audience,
  onAudienceChange,
  contentFilter,
  onContentFilterChange,
  verifiedOnly,
  onVerifiedOnlyChange
}: {
  title: string;
  panelId: string;
  panelClassName?: string;
  open: boolean;
  onToggle: () => void;
  activeCount: number;
  includeAudience?: boolean;
  audience?: FeedAudience;
  onAudienceChange?: (audience: FeedAudience) => void;
  contentFilter: ContentFilterSelection;
  onContentFilterChange: (selection: ContentFilterSelection) => void;
  verifiedOnly: boolean;
  onVerifiedOnlyChange: (verifiedOnly: boolean) => void;
}) {
  const audienceOptions: readonly { value: FeedAudience; label: string }[] = [
    { value: "all", label: "Everyone" },
    { value: "people", label: "People" },
    { value: "communities", label: "Communities" }
  ];

  return (
    <section className={`panel following-filters-panel${panelClassName ? ` ${panelClassName}` : ""}`}>
      <button
        className="following-filters-toggle"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="panel-label">{title}</span>
        {activeCount > 0 ? (
          <span className="following-filters-count">
            {activeCount}
            <span className="sr-only"> active {activeCount === 1 ? "filter" : "filters"}</span>
          </span>
        ) : null}
        <svg className="following-filters-chevron" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m3 6 5 5 5-5" />
        </svg>
      </button>
      <div
        className={`following-filters-collapse ${open ? "is-open" : ""}`}
        id={panelId}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="following-filters-clip">
          <div className="following-filters-body">
            <button
              className={`filter-button trust-filter ${verifiedOnly ? "active" : ""}`}
              type="button"
              aria-pressed={verifiedOnly}
              onClick={() => onVerifiedOnlyChange(!verifiedOnly)}
            >
              Verified only
            </button>
            {includeAudience ? (
              <div className="filter-list">
                {audienceOptions.map((option) => (
                  <button
                    key={option.value}
                    className={`filter-button ${audience === option.value ? "active" : ""}`}
                    type="button"
                    aria-pressed={audience === option.value}
                    onClick={() => onAudienceChange?.(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}
            <p className="panel-label filter-subheading">Content</p>
            <div className="filter-list">
              <button
                className={`filter-button ${contentFilter === "all" ? "active" : ""}`}
                type="button"
                aria-pressed={contentFilter === "all"}
                onClick={() => onContentFilterChange("all")}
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
                    onClick={() => onContentFilterChange(toggleContentFilter(contentFilter, type))}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SocialShell({
  feed,
  mode = "following",
  discoveryPaging
}: {
  feed: FeedPost[];
  mode?: "following" | "discovery";
  discoveryPaging?: DiscoveryPaging;
}) {
  const { user: viewer, ready: authReady } = useAuth();
  const { blockedPairs, isBlocked } = useBlocks();
  const router = useRouter();
  const { followedUserIds, isFollowing, toggleFollow } = useFollow();
  const { communities } = useCommunityStore();
  const { joinedIds: joinedCommunityIds } = useCommunityMembership();
  const { displayName: profileDisplayName, avatarImage: profileAvatarImage } = useProfileAppearance();
  const dailyPicture = useDailyPicture();
  const isDiscovery = mode === "discovery";
  const [audience, setAudience] = useState<FeedAudience>("all");
  const [contentFilter, setContentFilter] = useState<ContentFilterSelection>("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<RecentSearchEntry[]>([]);
  const headingRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  useRootBackdrop(headingRef);
  const postMutations = usePostMutations();
  const { localPosts, addPost, repostPost } = postMutations;
  const seededCommunityPosts = useMemo(
    () => getSeededCommunityFeedPosts(communities),
    [communities]
  );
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
  const hasDiscoveryFilters = hasContentFilter || verifiedOnly;
  const activeFilterCount =
    (!isDiscovery && audience !== "all" ? 1 : 0) +
    (hasContentFilter ? 1 : 0) +
    (verifiedOnly ? 1 : 0);

  useIsomorphicLayoutEffect(() => {
    setVerifiedOnly(readVerifiedOnlyFilter());
  }, []);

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

  // The feed candidate list: the viewer's own posts and reposts, seeded
  // community posts, and posts from accounts they follow. Community posts
  // stay out of Discovery and only enter Following for their members.
  const followedFeedPosts = useMemo(
    () =>
      getFollowingFeedPosts([...localPosts, ...feed], {
        viewer,
        followed: activeFollowedUserIds,
        blocks: blockedPairs,
        communities,
        joinedIds: joinedCommunityIds,
        seededCommunityPosts,
        resolvePost: postMutations.resolvePost,
        isDeleted: postMutations.isDeleted
      }),
    [
    activeFollowedUserIds,
    blockedPairs,
    communities,
    feed,
    joinedCommunityIds,
    localPosts,
    postMutations,
    seededCommunityPosts,
    viewer
  ]);

  const discoveryFeedPosts = useMemo(() => {
    return filterPostsBySearch(
      feed
        .map((post) => postMutations.resolvePost(post))
        .filter((post) => !hasDeletedPostInChain(post, postMutations.isDeleted))
        .filter((post) => !isPostFromBlockedUser(post, viewer?.id, blockedPairs))
        .filter((post) => matchesContentFilter(contentFilter, (post.contentType ?? "text") as ContentFilter))
        .filter((post) => !verifiedOnly || post.author?.verified),
      searchQuery
    );
  }, [blockedPairs, contentFilter, feed, postMutations, searchQuery, verifiedOnly, viewer?.id]);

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
      !getPostCommunityId(post) &&
      post.authorId !== viewer?.id &&
      post.visibility === "everyone" &&
      post.tags?.length &&
      !isPostFromBlockedUser(post, viewer?.id, blockedPairs)
    ),
    [blockedPairs, feed, viewer?.id]
  );
  const followablePeople = peopleToFollow.filter(
    (person) => !isBlocked(person.id)
  );
  function changeVerifiedOnly(next: boolean) {
    setVerifiedOnly(next);
    writeVerifiedOnlyFilter(next);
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

  function submitPost(draft: ComposerPostDraft) {
    if (!viewer || !draft.visibility) return;

    const viewerDisplayName = profileDisplayName ?? viewer.displayName;
    addPost({
      id: `local-${Date.now()}`,
      authorId: viewer.id,
      text: draft.text,
      tags: draft.tags.length ? draft.tags : undefined,
      createdAt: new Date().toISOString(),
      visibility: draft.visibility,
      contentType: draft.contentType,
      poll: draft.poll ?? undefined,
      images: draft.images.length ? draft.images : undefined,
      author: {
        displayName: viewerDisplayName,
        username: viewer.username,
        verified: viewer.verified,
        verificationType: viewer.verificationType,
        avatar: viewer.avatar
      }
    });
  }

  function renderDailyPictureTeaser(className?: string) {
    return (
      <section
        className={`panel daily-picture-teaser${className ? ` ${className}` : ""}`}
      >
        <p className="panel-label">Daily Picture</p>
        {dailyPicture.ready ? (
          <>
            <Link className="daily-picture-teaser-link" href="/daily-picture">
              <h3>
                {dailyPicture.isOpen
                  ? dailyPicture.todayPost
                    ? "Today's picture is in."
                    : "It's time for today's picture."
                  : "Yesterday's pictures are here."}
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
                  : "See what people shared yesterday."}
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
          <p className="muted">Getting today&apos;s picture ready...</p>
        )}
        <Link className="text-button daily-picture-teaser-action" href="/daily-picture">
          {dailyPicture.ready && dailyPicture.isOpen
            ? dailyPicture.todayPost
              ? "See today's pictures →"
              : "Take today's picture →"
            : "See yesterday's pictures →"}
        </Link>
      </section>
    );
  }

  return (
    <AppShell>
      <main className={isDiscovery ? "layout layout-discovery" : "layout"}>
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
              <FeedFiltersPanel
                title="Discovery filters"
                panelId="discovery-filters"
                panelClassName="discovery-filters-panel"
                open={filtersOpen}
                onToggle={() => setFiltersOpen((open) => !open)}
                activeCount={activeFilterCount}
                contentFilter={contentFilter}
                onContentFilterChange={setContentFilter}
                verifiedOnly={verifiedOnly}
                onVerifiedOnlyChange={changeVerifiedOnly}
              />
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
              <FeedFiltersPanel
                title="Following filters"
                panelId="following-filters"
                open={filtersOpen}
                onToggle={() => setFiltersOpen((open) => !open)}
                activeCount={activeFilterCount}
                includeAudience
                audience={audience}
                onAudienceChange={setAudience}
                contentFilter={contentFilter}
                onContentFilterChange={setContentFilter}
                verifiedOnly={verifiedOnly}
                onVerifiedOnlyChange={changeVerifiedOnly}
              />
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
              <PostComposer
                idPrefix="composer"
                resetKey={viewer.id}
                avatar={(viewer.avatar ?? (profileDisplayName ?? viewer.displayName).slice(0, 2)).toUpperCase()}
                avatarImage={profileAvatarImage}
                heading="Share something with your network"
                textareaLabel="Create a post"
                placeholder="What is on your mind?"
                submitLabel="Post"
                authorDisplayName={profileDisplayName ?? viewer.displayName}
                viewerVerified={viewer.verified}
                relatedPosts={tagSources}
                onSubmit={submitPost}
              />
            ) : (
              <SignInPrompt
                eyebrow="Your feed"
                title="Sign in to share a post"
                description="Reading is open to everyone. Sign in to post, comment, and repost."
                actionLabel="Sign in to post"
              />
            )
          ) : null}

          {!isDiscovery
            ? renderDailyPictureTeaser("daily-picture-teaser-mobile")
            : null}

          {isDiscovery ? (
            <DiscoveryFeed
              posts={discoveryFeedPosts}
              onRepost={viewer ? repostPost : undefined}
              onTagClick={selectTag}
              isSearching={hasSearchQuery}
              hasActiveFilters={hasDiscoveryFilters}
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
                        showCommunityBadge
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
              {followablePeople.length ? (
              <section className="panel discovery-people-panel">
                <p className="panel-label">People to follow</p>
                <div className="rail-list people-list">
                  {followablePeople.map((person) => {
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
              ) : null}
              <section className="panel discovery-trending-panel">
                <p className="panel-label">Trending now</p>
                <DiscoveryTrendingList tags={trendingTags} onSelect={selectTag} />
              </section>
              <SidebarAd placement="discovery-right" />
            </>
          ) : (
            <>
              {renderDailyPictureTeaser("daily-picture-teaser-desktop")}
              <SidebarAd placement="following-right" />
            </>
          )}
        </aside>
      </main>
    </AppShell>
  );
}
