"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getCurrentDailyPrompt, promptResponsePreviews } from "@/lib/daily-prompt";
import { profileNameColorStyles } from "@/lib/personalization";
import { canViewPostForViewer, isInViewerFollowingFeed } from "@/lib/social-rules";
import { useAuth } from "./auth-provider";
import { AdvertisingProvider, SidebarAd, TopBannerAd } from "./banner-ad";
import { DiscoveryFeed } from "./discovery-feed";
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
        <div className="brand-wrap">
          <NativLogo variant="primary" />
        </div>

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
                  {viewerName ?? viewer.username}
                </span>
                {viewer.verified ? (
                  <VerifiedSeal
                    className="user-profile-verified-seal"
                    variant={viewer.verificationType ?? "standard"}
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
  { id: "user-3", name: "Horizon", username: "@horizon" },
  { id: "user-5", name: "Studio North", username: "@studionorth" },
  { id: "user-4", name: "Field Notes", username: "@fieldnotes" }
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
  const [contentType, setContentType] = useState<"all" | "text" | "photo" | "long-form">("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [composerText, setComposerText] = useState("");
  const [localPosts, setLocalPosts] = useState<FeedPost[]>([]);
  const postMutations = usePostMutations();
  const prompt = getCurrentDailyPrompt();
  // The follow graph is session-scoped demo state: seeded per account, then
  // changed by the Follow buttons and reset on sign-out.
  const activeFollowedUserIds = followedUserIds;
  const followedResponses = promptResponsePreviews.filter((response) => activeFollowedUserIds.has(response.userId));
  const [promptResponses, setPromptResponses] = useState(followedResponses.slice(0, 3));
  const activeFilterCount =
    (audience !== "all" ? 1 : 0) + (contentType !== "all" ? 1 : 0) + (verifiedOnly ? 1 : 0);

  useEffect(() => {
    setPromptResponses([...followedResponses].sort(() => Math.random() - 0.5).slice(0, 3));
  }, [activeFollowedUserIds, viewer?.id]);

  // Draft posts and reposts belong to the account that made them.
  useEffect(() => {
    setLocalPosts([]);
    setComposerText("");
  }, [viewer?.id]);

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
      .filter((post) => contentType === "all" || (post.contentType ?? "text") === contentType)
      .filter((post) => !verifiedOnly || post.author?.verified);
  }, [audience, contentType, followedFeedPosts, verifiedOnly]);
  const followsAccounts = activeFollowedUserIds.size > 0;
  const filtersHidePosts = activeFilterCount > 0 && followedFeedPosts.length > 0;

  function submitPost() {
    const text = composerText.trim();
    if (!text || !viewer) return;
    setLocalPosts((posts) => [{
      id: `local-${Date.now()}`,
      authorId: viewer.id,
      text,
      createdAt: new Date().toISOString(),
      visibility: "everyone",
      contentType: "text",
      author: {
        displayName: viewer.displayName,
        username: viewer.username,
        verified: viewer.verified,
        verificationType: viewer.verificationType,
        avatar: viewer.avatar
      }
    }, ...posts]);
    setComposerText("");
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
              <section className="panel">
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
                        {(["all", "text", "photo", "long-form"] as const).map((type) => <button key={type} className={`filter-button ${contentType === type ? "active" : ""}`} type="button" onClick={() => setContentType(type)}>{type === "all" ? "All content" : type}</button>)}
                      </div>
                      <button className={`filter-button trust-filter ${verifiedOnly ? "active" : ""}`} type="button" onClick={() => setVerifiedOnly((value) => !value)}>Verified only</button>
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
                <textarea aria-label="Create a post" value={composerText} onChange={(event) => setComposerText(event.target.value)} placeholder="What is on your mind?" rows={3} />
                <div className="composer-actions">
                  <button className="text-button" type="button">Add image</button>
                  <button className="primary-action" type="button" onClick={submitPost} disabled={!composerText.trim()}>Post</button>
                </div>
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
                        canRepost={Boolean(viewer)}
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
                        <span>{person.username}</span>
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
