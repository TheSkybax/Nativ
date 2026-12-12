"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  isCommunityVisibleInDirectory,
  type ManagedCommunity
} from "@/lib/community-admin";
import {
  filterCommunitiesBySearch,
  getCommunityHref,
  getPopularCommunityTags,
  normalizeCommunitySearchQuery
} from "@/lib/communities";
import { CommunityJoinButton } from "./community-join-button";
import { useAuth } from "./auth-provider";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";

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

  return (
    <article className="community-directory-card">
      <div className="community-icon">{community.name.slice(0, 2).toUpperCase()}</div>
      <div className="community-card-header">
        <div>
          <p className="eyebrow">{community.visibility}</p>
          <h3>{community.name}</h3>
        </div>
        <div className="community-card-pills">
          {isAdmin ? <span className="pill soft community-card-admin-pill">Admin</span> : null}
          {community.verifiedOnly ? <span className="pill soft">Verified</span> : null}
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
            : joined
              ? "Joined"
              : `${community.moderatorCount} ${community.moderatorCount === 1 ? "moderator" : "moderators"}`}
        </span>
      </div>
      <Link className="community-card-link" href={getCommunityHref(community.slug)}>
        Open community →
      </Link>
    </article>
  );
}

export function CommunityDirectory() {
  const { communities } = useCommunityStore();
  const { joinedIds } = useCommunityMembership();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const normalizedQuery = normalizeCommunitySearchQuery(query);
  const visibleCommunities = useMemo(
    () =>
      communities.filter((community) =>
        isCommunityVisibleInDirectory(community, user?.id ?? null, joinedIds)
      ),
    [communities, joinedIds, user?.id]
  );
  const popularTags = useMemo(
    () => getPopularCommunityTags(visibleCommunities),
    [visibleCommunities]
  );
  const filteredCommunities = useMemo(
    () => filterCommunitiesBySearch(visibleCommunities, query, selectedTags),
    [query, selectedTags, visibleCommunities]
  );

  function toggleSelectedTag(tag: string) {
    setSelectedTags((current) =>
      current.includes(tag) ? current.filter((selected) => selected !== tag) : [...current, tag]
    );
  }

  const myCommunities = filteredCommunities.filter((community) => joinedIds.has(community.id));
  const discoverCommunities = filteredCommunities.filter((community) => !joinedIds.has(community.id));

  return (
    <>
      <section className="community-directory-toolbar">
        <div>
          <p className="eyebrow">Communities</p>
          <h1>Find your people</h1>
        </div>
        <Link className="primary-action" href="/communities/new">+ Create community</Link>
      </section>

      <section className="community-search panel">
        <label htmlFor="community-search">Search communities</label>
        <input
          id="community-search"
          type="search"
          value={query}
          placeholder="Search by name, description, or tag"
          onChange={(event) => setQuery(event.target.value)}
        />
        {popularTags.length ? (
          <div className="community-popular-tags">
            <span className="community-popular-tags-label" id="community-popular-tags-label">
              Popular tags
            </span>
            <div
              className="community-popular-tags-list"
              role="group"
              aria-labelledby="community-popular-tags-label"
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
                onClick={() => setSelectedTags([])}
              >
                Clear tags
              </button>
            ) : null}
          </div>
        ) : null}
        <p className="sr-only" role="status">
          {normalizedQuery || selectedTags.length
            ? filteredCommunities.length === 0
              ? "No communities match this search."
              : `${filteredCommunities.length} ${
                  filteredCommunities.length === 1 ? "community matches" : "communities match"
                } this search.`
            : ""}
        </p>
      </section>

      <section className="directory-section">
        <div className="directory-section-heading">
          <div><p className="eyebrow">Your spaces</p><h2>My communities</h2></div>
        </div>
        {myCommunities.length ? <div className="community-directory-grid">{myCommunities.map((community) => <CommunityCardView key={community.id} community={community} joined viewerId={user?.id ?? null} />)}</div> : <div className="empty-state">No joined communities match this search.</div>}
      </section>

      <section className="directory-section">
        <div className="directory-section-heading">
          <div><p className="eyebrow">Explore</p><h2>Discover communities</h2></div>
        </div>
        {discoverCommunities.length ? <div className="community-directory-grid">{discoverCommunities.map((community) => <div key={community.id}><CommunityCardView community={community} joined={false} viewerId={user?.id ?? null} /><CommunityJoinButton community={community} variant="directory" /></div>)}</div> : <div className="empty-state">No new communities match this search.</div>}
      </section>
    </>
  );
}
