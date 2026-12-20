"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  getCommunitiesVisibleToViewer,
  getCommunityVisibilityLabel,
  type ManagedCommunity
} from "@/lib/community-admin";
import {
  filterCommunitiesBySearch,
  getCommunityHref,
  getPopularCommunityTags,
  normalizeCommunitySearchQuery
} from "@/lib/communities";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";
import { useRootBackdrop } from "./use-root-backdrop";

function CommunityCardView({
  community,
  joined,
  viewerId
}: {
  community: ManagedCommunity;
  joined: boolean;
  viewerId: string | null;
}) {
  const isAdmin = Boolean(viewerId && community.founderId === viewerId);
  const isModerator = Boolean(viewerId && community.moderatorIds.includes(viewerId));
  const invited = Boolean(
    viewerId && community.invites.some((invite) => invite.userId === viewerId)
  );

  return (
    <Link
      className="community-directory-card"
      href={getCommunityHref(community.slug)}
      aria-label={`Open ${community.name}`}
    >
      <div className="community-icon">{community.name.slice(0, 2).toUpperCase()}</div>
      <div className="community-card-header">
        <div>
          <p className="eyebrow">{getCommunityVisibilityLabel(community.visibility)}</p>
          <h3>{community.name}</h3>
        </div>
        <div className="community-card-pills">
          {isAdmin ? <span className="pill soft community-card-admin-pill">Admin</span> : null}
          {community.verifiedOnly ? <span className="pill soft">Verified only</span> : null}
        </div>
      </div>
      <p className="community-description">{community.description}</p>
      <div className="tag-row">
        {community.tags.map((tag) => <span key={tag} className="tag">#{tag}</span>)}
      </div>
      <div className="community-stat-row">
        <span>{community.members.toLocaleString("en-US")} members</span>
        <span>
          {isAdmin
            ? "You run this community"
            : isModerator
              ? "You help run this community"
              : joined
                ? "Joined"
                : invited
                  ? "Invited"
                  : `${community.moderatorCount} ${community.moderatorCount === 1 ? "moderator" : "moderators"}`}
        </span>
      </div>
    </Link>
  );
}

function getSearchStatus(hasFilters: boolean, count: number) {
  if (!hasFilters) {
    return "";
  }

  if (count === 0) {
    return "No communities match this search.";
  }

  return `${count} ${count === 1 ? "community matches" : "communities match"} this search.`;
}

export function CommunityDirectory() {
  const { communities, ready: communitiesReady } = useCommunityStore();
  const { joinedIds } = useCommunityMembership();
  const { user, ready: authReady } = useAuth();
  const { blockedPairs } = useBlocks();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLDivElement | null>(null);
  useRootBackdrop(headingRef);
  const [query, setQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const normalizedQuery = normalizeCommunitySearchQuery(query);
  const viewerReady = authReady && communitiesReady;
  const visibleCommunities = useMemo(
    () =>
      viewerReady
        ? getCommunitiesVisibleToViewer(
            communities,
            user?.id ?? null,
            joinedIds,
            blockedPairs
          )
        : [],
    [blockedPairs, communities, joinedIds, user?.id, viewerReady]
  );
  const popularTags = useMemo(
    () => getPopularCommunityTags(visibleCommunities),
    [visibleCommunities]
  );
  const filteredCommunities = useMemo(
    () => filterCommunitiesBySearch(visibleCommunities, query, selectedTags),
    [query, selectedTags, visibleCommunities]
  );

  if (!viewerReady) {
    return (
      <section className="empty-state" aria-busy="true">
        <p className="muted">Loading communities…</p>
      </section>
    );
  }

  function toggleSelectedTag(tag: string) {
    setSelectedTags((current) =>
      current.includes(tag) ? current.filter((selected) => selected !== tag) : [...current, tag]
    );
  }

  function clearSelectedTags() {
    setSelectedTags([]);
    searchInputRef.current?.focus();
  }

  const hasFilters = Boolean(normalizedQuery || selectedTags.length);
  const myCommunities = filteredCommunities.filter((community) => joinedIds.has(community.id));
  const discoverCommunities = filteredCommunities.filter((community) => !joinedIds.has(community.id));
  const noJoinedCopy = selectedTags.length
    ? "No joined communities match all selected tags."
    : "No joined communities match this search.";
  const noDiscoverCopy = selectedTags.length
    ? "No new communities match all selected tags."
    : "No new communities match this search.";

  return (
    <>
      <section className="community-directory-toolbar">
        <div ref={headingRef} className="root-backdrop-target">
          <p className="eyebrow">Communities</p>
          <h1>Find your people</h1>
        </div>
        <Link className="primary-action" href="/communities/new">+ Create community</Link>
      </section>

      <section className="community-search panel">
        <label htmlFor="community-search">Search communities</label>
        <input
          id="community-search"
          ref={searchInputRef}
          type="search"
          value={query}
          placeholder="Search by name, description, or tag"
          onChange={(event) => setQuery(event.target.value)}
        />
        {popularTags.length ? (
          <>
            <p className="community-popular-tags-hint" id="community-popular-tags-hint">
              Choose one or more tags to narrow the list.
            </p>
            <div className="community-popular-tags">
              <span className="community-popular-tags-label" id="community-popular-tags-label">
                Popular tags
              </span>
              <div
                className="community-popular-tags-list"
                role="group"
                aria-labelledby="community-popular-tags-label"
                aria-describedby="community-popular-tags-hint"
              >
                {popularTags.map((tag) => {
                  const isActive = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      className={`tag community-popular-tag${isActive ? " is-active" : ""}`}
                      type="button"
                      aria-label={`Filter by ${tag}`}
                      aria-pressed={isActive}
                      onClick={() => toggleSelectedTag(tag)}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
              {selectedTags.length ? (
                <button
                  className="community-clear-tags"
                  type="button"
                  onClick={clearSelectedTags}
                >
                  Clear tags
                </button>
              ) : null}
            </div>
          </>
        ) : null}
        <p className="sr-only" role="status">
          {getSearchStatus(hasFilters, filteredCommunities.length)}
        </p>
      </section>

      <section className="directory-section">
        <div className="directory-section-heading">
          <div><p className="eyebrow">Your spaces</p><h2>My communities</h2></div>
        </div>
        {myCommunities.length ? <div className="community-directory-grid">{myCommunities.map((community) => <CommunityCardView key={community.id} community={community} joined viewerId={user?.id ?? null} />)}</div> : <div className="empty-state">{noJoinedCopy}</div>}
      </section>

      <section className="directory-section">
        <div className="directory-section-heading">
          <div><p className="eyebrow">Explore</p><h2>Discover communities</h2></div>
        </div>
        {discoverCommunities.length ? <div className="community-directory-grid">{discoverCommunities.map((community) => <CommunityCardView key={community.id} community={community} joined={false} viewerId={user?.id ?? null} />)}</div> : <div className="empty-state">{noDiscoverCopy}</div>}
      </section>
    </>
  );
}
