"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { CommunityVisibility } from "@/lib/community-rules";
import {
  canViewCommunityPost,
  createCommunityPost,
  getCommunityAudienceNote,
  getCommunityPostingAudienceLabel,
  getCommunityPostingGate,
  getSeededCommunityFeedPosts
} from "@/lib/community-posts";
import { hasDeletedPostInChain } from "@/lib/post-reposts";
import {
  canViewCommunityPostAuthor,
  isCommunityOwnerBlocked
} from "@/lib/community-blocks";
import { filterPostsBySearch } from "@/lib/post-search";
import {
  canModerateCommunityMember,
  canReadCommunityPosts,
  communityAdminCapabilities,
  communityModeratorCapabilities,
  formatCommunityKickRemainingTime,
  getCommunityInviteError,
  getCommunityKickHistory,
  getCommunityKickNotice,
  getCommunityLeadershipIds,
  getCommunityVisibilityLabel,
  getCommunityViewerRole,
  getCommunityVisibleTabs,
  getLatestBanReason,
  isCommunityBanned,
  maxCommunityAnnouncementLength,
  maxCommunityAnnouncements,
  maxCommunityModerators,
  maxCommunityRuleLength,
  maxCommunityRules,
  normalizeCommunityUsername,
  resolveCommunityInviteUser,
  type CommunityTabId
} from "@/lib/community-admin";
import { demoPeople, type DemoPerson } from "@/lib/demo-people";
import { getProfileNameColorClassName, profileNameColorStyles } from "@/lib/personalization";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { CommunityJoinButton } from "./community-join-button";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";
import { FeedPostCard, type FeedPost } from "./feed-post-card";
import { FeedSearch } from "./feed-search";
import { LinkedText } from "./linked-text";
import { PersonLink } from "./person-link";
import { CommunityMemberActionDialog } from "./community-member-action-dialog";
import { PeopleDialog } from "./people-dialog";
import { PostComposer, type ComposerPostDraft } from "./post-composer";
import { ProfileAvatar } from "./profile-avatar";
import { usePostMutations } from "./post-mutations-provider";
import { useResolvedProfileNameColor } from "./viewer-badge-provider";
import { useProfileAppearance } from "./profile-appearance-provider";
import { useCommunityKickCooldown } from "./use-community-kick-cooldown";

type PeopleListKind = "members" | "moderators";

const communityTabLabels: Record<CommunityTabId, string> = {
  overview: "Overview",
  rules: "Rules",
  announcements: "Announcements",
  settings: "Settings",
  audit: "Audit log"
};

const visibilityHelp: Record<CommunityVisibility, string> = {
  public: "Anyone can find and open this community.",
  restricted: "People can find it, but only verified accounts can join and take part.",
  private: "A quieter space for a smaller, closer group. Only invited people can find and join it."
};

const communityDateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC"
});

function formatCommunityDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : communityDateFormat.format(date);
}

const communityDateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

function formatCommunityDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : communityDateTimeFormat.format(date);
}

function formatModeratorCountLabel(moderatorCount: number, hasAdmin: boolean) {
  const moderatorLabel = `${moderatorCount} ${
    moderatorCount === 1 ? "moderator" : "moderators"
  }`;
  return hasAdmin ? `1 admin and ${moderatorLabel}` : moderatorLabel;
}

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "NA"
  );
}

function resolveCommunityPerson(
  userId: string,
  viewer: { id: string; displayName: string; avatar: string } | null
) {
  const person = demoPeople.find((entry) => entry.userId === userId);
  if (person) {
    return {
      name: viewer?.id === userId ? viewer.displayName : person.displayName,
      avatar: person.avatar
    };
  }

  if (viewer?.id === userId) {
    return { name: viewer.displayName, avatar: viewer.avatar };
  }

  return {
    name: "Community member",
    avatar: getInitials(userId.replace(/^demo-/, "").replace(/-/g, " "))
  };
}

// PeopleDialog works with the shared person shape. Seeded people already have
// one; the founder or viewer of a new community is built from their session.
function resolveDemoPerson(
  userId: string,
  viewer: { id: string; displayName: string; avatar: string } | null
): DemoPerson {
  const person = demoPeople.find((entry) => entry.userId === userId);
  if (person) {
    return viewer?.id === userId ? { ...person, displayName: viewer.displayName } : person;
  }

  const resolved = resolveCommunityPerson(userId, viewer);
  return {
    userId,
    displayName: resolved.name,
    username:
      userId.replace(/^demo-/, "").replace(/[^a-z0-9]+/gi, "").toLowerCase() ||
      "member",
    avatar: resolved.avatar,
    hasProfile: viewer?.id === userId
  };
}

const demoProfileCount = demoPeople.filter((person) => person.hasProfile).length;

export function CommunitySpace({ slug }: { slug: string }) {
  const { communities, ready, addRule, removeRule, addAnnouncement, removeAnnouncement, addModerator, removeModerator, inviteMember, removeInvite, kickMember, banMember, unbanMember, updateSettings } =
    useCommunityStore();
  const { hasJoined, joinedIds, getJoinedUserIds, removeMembership } = useCommunityMembership();
  const { localPosts, addPost, resolvePost, isDeleted } = usePostMutations();
  const { user, ready: authReady } = useAuth();
  const { isBlocked, blockedPairs } = useBlocks();
  const { displayName: profileDisplayName, avatarImage: profileAvatarImage } = useProfileAppearance();
  const nameColor = useResolvedProfileNameColor();
  const [activeTab, setActiveTab] = useState<CommunityTabId>("overview");
  const [peopleList, setPeopleList] = useState<PeopleListKind | null>(null);
  const peopleTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [ruleDraft, setRuleDraft] = useState("");
  const [announcementDraft, setAnnouncementDraft] = useState("");
  const [moderatorChoice, setModeratorChoice] = useState("");
  const [inviteUsername, setInviteUsername] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteNotice, setInviteNotice] = useState("");
  const [memberNotice, setMemberNotice] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberActionTarget, setMemberActionTarget] = useState<{
    person: DemoPerson;
    action: "kick" | "ban";
  } | null>(null);
  const [postSearchQuery, setPostSearchQuery] = useState("");
  const postSearchInputRef = useRef<HTMLInputElement | null>(null);

  const community = communities.find((entry) => entry.slug === slug);
  const role = getCommunityViewerRole(
    community ?? { founderId: "", moderatorIds: [] },
    user?.id ?? null
  );
  const isAdmin = role === "admin";
  const isStaffViewer = isAdmin || role === "moderator";
  const visibleTabIds = useMemo(() => getCommunityVisibleTabs(role), [role]);
  const viewer = useMemo(
    () => user
      ? { id: user.id, displayName: profileDisplayName ?? user.displayName, avatar: user.avatar }
      : null,
    [user, profileDisplayName]
  );
  const kickCooldownRemainingMs = useCommunityKickCooldown(community, user?.id ?? null);

  const announcements = useMemo(
    () =>
      community
        ? [...community.announcements].sort(
            (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt)
          )
        : [],
    [community]
  );

  // Community posts use the same card as the Following feed: seeded posts,
  // including demo posts tagged with this community, plus local posts.
  const communityPosts = useMemo<FeedPost[]>(() => {
    if (!community) {
      return [];
    }

    const seededPosts = getSeededCommunityFeedPosts(communities).filter(
      (post) => post.communityId === community.id
    );
    const localCommunityPosts = localPosts
      .filter((post) => post.communityId === community.id)
      .map((post) => resolvePost(post));
    const uniquePosts = new Map<string, FeedPost>();
    for (const post of [...localCommunityPosts, ...seededPosts]) {
      if (!uniquePosts.has(post.id)) {
        uniquePosts.set(post.id, post);
      }
    }

    const postViewer = user ? { id: user.id, verified: user.verified === true } : null;

    return [...uniquePosts.values()]
      .filter((post) => !hasDeletedPostInChain(post, isDeleted))
      .filter((post) => canViewCommunityPostAuthor(community, post, user?.id, blockedPairs))
      .filter((post) =>
        canViewCommunityPost(post, postViewer, communities, joinedIds, {
          blocks: blockedPairs
        })
      )
      .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));
  }, [blockedPairs, communities, community, isDeleted, joinedIds, localPosts, resolvePost, user]);

  const filteredCommunityPosts = useMemo(
    () => filterPostsBySearch(communityPosts, postSearchQuery),
    [communityPosts, postSearchQuery]
  );
  const hasPostSearch = Boolean(postSearchQuery.trim());

  const communityTagSources = useMemo(
    () =>
      communityPosts.filter(
        (post) => post.authorId !== user?.id && Boolean(post.tags?.length)
      ),
    [communityPosts, user?.id]
  );

  const moderatorCandidates = useMemo(() => {
    if (!community) {
      return [];
    }

    const excluded = new Set([
      community.founderId,
      ...community.moderatorIds,
      ...community.bannedUserIds,
      ...community.kickedUserIds
    ]);
    return demoPeople
      .filter((person) => !excluded.has(person.userId) && !isBlocked(person.userId))
      .sort((first, second) => first.displayName.localeCompare(second.displayName));
  }, [community, isBlocked]);

  const leadershipPeople = useMemo(() => {
    if (!community) {
      return [];
    }

    return getCommunityLeadershipIds(community).map((userId) =>
      resolveDemoPerson(userId, viewer)
    );
  }, [community, viewer]);

  const memberPeople = useMemo(() => {
    if (!community) {
      return [];
    }

    const listViewer = viewer;
    const ids: string[] = [];
    const seen = new Set<string>();
    const removed = (userId: string) =>
      community.bannedUserIds.includes(userId) || community.kickedUserIds.includes(userId);
    // Moderators stay in the roster because their posts stay visible in the
    // community. Staff also keep seeing blocked members for moderation.
    const add = (userId: string | null | undefined, keepBlocked = false) => {
      if (!userId || seen.has(userId)) {
        return;
      }
      if (isBlocked(userId) && !keepBlocked && !isStaffViewer) {
        return;
      }
      seen.add(userId);
      ids.push(userId);
    };

    add(community.founderId, true);
    community.moderatorIds.forEach((userId) => add(userId, true));

    // Seeded spaces show a small sample of demo members instead of inventing
    // thousands of accounts to match the headline count.
    if (community.members > demoProfileCount) {
      for (const person of demoPeople) {
        if (person.hasProfile && !removed(person.userId)) {
          add(person.userId);
        }
      }
    }

    for (const userId of getJoinedUserIds(community.id)) {
      if (!removed(userId)) {
        add(userId);
      }
    }

    if (user && joinedIds.has(community.id) && !removed(user.id)) {
      add(user.id);
    }

    return ids.map((userId) => resolveDemoPerson(userId, listViewer));
  }, [community, getJoinedUserIds, isBlocked, isStaffViewer, joinedIds, user, viewer]);

  const filteredMemberPeople = useMemo(() => {
    const query = memberSearch.trim().toLowerCase().replace(/^@+/, "");
    if (!query) {
      return memberPeople;
    }

    return memberPeople.filter(
      (person) =>
        person.displayName.toLowerCase().includes(query) ||
        person.username.toLowerCase().includes(query)
    );
  }, [memberPeople, memberSearch]);

  const bannedPeople = useMemo(
    () =>
      community
        ? community.bannedUserIds
            .filter((userId) => isStaffViewer || !isBlocked(userId))
            .map((userId) => resolveDemoPerson(userId, viewer))
        : [],
    [community, isBlocked, isStaffViewer, viewer]
  );

  const auditEntries = useMemo(
    () =>
      community
        ? [...community.auditLog].sort(
            (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt)
          )
        : [],
    [community]
  );

  const kickEntries = useMemo(
    () => (community ? getCommunityKickHistory(community) : []),
    [community]
  );

  const otherAuditEntries = useMemo(
    () => auditEntries.filter((entry) => entry.action !== "member-kicked"),
    [auditEntries]
  );

  function closePeopleList() {
    setPeopleList(null);
    peopleTriggerRef.current?.focus();
  }

  const invitedPeople = useMemo(
    () =>
      community
        ? [...community.invites]
            .sort(
              (first, second) => Date.parse(second.invitedAt) - Date.parse(first.invitedAt)
            )
            .map((invite) => {
              const user = resolveCommunityInviteUser(invite.username);
              return {
                ...invite,
                avatar: user?.avatar ?? invite.username.slice(0, 2).toUpperCase()
              };
            })
        : [],
    [community]
  );

  useEffect(() => {
    if (activeTab !== "overview" && !visibleTabIds.includes(activeTab)) {
      setActiveTab("overview");
    }
  }, [activeTab, visibleTabIds]);

  // The static export is prerendered without a session. Wait for the browser
  // session and community store before showing any community details, so a
  // banned person never sees the page or its posts, even before auth loads.
  if (!authReady || !ready) {
    return (
      <div className="community-space-page">
        <section className="panel community-missing-panel" aria-busy="true">
          <p className="muted">Loading community…</p>
        </section>
      </div>
    );
  }

  if (!community) {
    return (
      <div className="community-space-page">
        <section className="panel community-missing-panel">
          {ready ? (
            <>
              <p className="eyebrow">Community</p>
              <h1>This community does not exist</h1>
              <p className="muted">
                It may have been removed, or the link may be wrong. Browse the directory to
                find another space.
              </p>
              <Link className="primary-action" href="/communities">
                Browse communities
              </Link>
            </>
          ) : (
            <p className="muted">Loading community…</p>
          )}
        </section>
      </div>
    );
  }

  if (user && isCommunityOwnerBlocked(community, user.id, blockedPairs)) {
    return (
      <div className="community-space-page">
        <section className="panel community-missing-panel" role="alert">
          <p className="eyebrow">Community unavailable</p>
          <h1>This community isn&apos;t available</h1>
          <p className="muted">This community is hidden from your experience.</p>
          <Link className="primary-action" href="/communities">
            Browse communities
          </Link>
        </section>
      </div>
    );
  }

  if (user && isCommunityBanned(community, user.id)) {
    return (
      <div className="community-space-page">
        <section className="panel community-missing-panel" role="alert">
          <p className="eyebrow">Community unavailable</p>
          <h1>You cannot view this community</h1>
          <p className="muted">
            You are banned from this community. Its page and posts are hidden.
          </p>
          <Link className="primary-action" href="/communities">
            Browse communities
          </Link>
        </section>
      </div>
    );
  }

  const founder = resolveCommunityPerson(community.founderId, viewer);
  const moderators = community.moderatorIds.map((userId) => ({
    userId,
    ...resolveCommunityPerson(userId, viewer)
  }));
  const founderIsViewer = user?.id === community.founderId;
  const invited = Boolean(
    user && community.invites.some((invite) => invite.userId === user.id)
  );
  const canViewPrivateContent =
    community.visibility !== "private" ||
    isAdmin ||
    role === "moderator" ||
    joinedIds.has(community.id) ||
    invited;
  const canReadPosts = canReadCommunityPosts(community, {
    viewerVerified: user?.verified === true,
    canViewPrivateContent
  });
  const visibleTabs = visibleTabIds.map((id) => ({
    id,
    label: communityTabLabels[id]
  }));
  const overviewAnnouncements = isAdmin ? announcements.slice(0, 1) : announcements;
  const overviewRules = isAdmin ? community.rules.slice(0, 3) : community.rules;
  const postingGate = getCommunityPostingGate(
    community,
    user ? { id: user.id, verified: user.verified } : null,
    joinedIds
  );
  const postingAudienceLabel = getCommunityPostingAudienceLabel(community.visibility);
  const postingAudienceNote = getCommunityAudienceNote(community.visibility);
  const ruleLimitReached = community.rules.length >= maxCommunityRules;
  const announcementLimitReached = announcements.length >= maxCommunityAnnouncements;

  function submitCommunityPost(draft: ComposerPostDraft) {
    if (!community || !user || postingGate !== "allowed") {
      return;
    }

    if (!draft.text && !draft.images.length && !draft.poll) {
      return;
    }

    const displayName = profileDisplayName ?? user.displayName;
    addPost(
      createCommunityPost({
        id: `community-local-${Date.now()}`,
        text: draft.text,
        tags: draft.tags,
        poll: draft.poll,
        images: draft.images,
        createdAt: new Date().toISOString(),
        community,
        authorId: user.id,
        author: {
          displayName,
          username: user.username,
          verified: user.verified,
          verificationType: user.verified ? user.verificationType : undefined,
          avatar: user.avatar ?? displayName.slice(0, 2).toUpperCase()
        }
      })
    );
  }

  function handleAddRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addRule(slug, ruleDraft);
    setRuleDraft("");
  }

  function handleAddAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addAnnouncement(slug, announcementDraft);
    setAnnouncementDraft("");
  }

  function handleAddModerator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addModerator(slug, moderatorChoice);
    setModeratorChoice("");
  }

  function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!community) {
      return;
    }

    const error = getCommunityInviteError(community, inviteUsername);
    if (error) {
      setInviteError(error);
      return;
    }

    const username = normalizeCommunityUsername(inviteUsername);
    inviteMember(community.slug, username);
    setInviteUsername("");
    setInviteError("");
    setInviteNotice(`Invite sent to @${username}.`);
  }

  function handleKickMember(person: DemoPerson, reason = "") {
    if (!community || !user || !canModerateCommunityMember(community, user.id, person.userId)) {
      return;
    }

    removeMembership(person.userId, community.id);
    kickMember(community.slug, user.id, person.userId, reason);
    setMemberActionTarget(null);
    setMemberNotice(getCommunityKickNotice(person.displayName, community.name));
  }

  function handleBanMember(person: DemoPerson, reason = "") {
    if (!community || !user || !canModerateCommunityMember(community, user.id, person.userId)) {
      return;
    }

    removeMembership(person.userId, community.id);
    banMember(community.slug, user.id, person.userId, reason);
    setMemberActionTarget(null);
    setMemberNotice(`${person.displayName} was banned from ${community.name}.`);
  }

  function handleUnbanMember(person: DemoPerson) {
    if (!community || !user || !canModerateCommunityMember(community, user.id, person.userId)) {
      return;
    }

    unbanMember(community.slug, user.id, person.userId);
    setMemberActionTarget(null);
    setMemberNotice(`${person.displayName} was unbanned.`);
  }

  return (
    <div className="community-space-page">
      <section className="community-space-hero">
        <Link className="back-link" href="/communities">
          ← Communities
        </Link>
        <div className="community-hero-title">
          <p className="eyebrow">{getCommunityVisibilityLabel(community.visibility)} community</p>
          <div className="community-hero-heading">
            <h1>{community.name}</h1>
            {role === "admin" ? (
              <span className="community-role-pill is-admin">Admin</span>
            ) : role === "moderator" ? (
              <span className="community-role-pill">Moderator</span>
            ) : null}
          </div>
          <p className="community-description">
            {canViewPrivateContent ? (
              <LinkedText text={community.description} />
            ) : (
              "This private community is invite-only. Ask the admin for an invite."
            )}
          </p>
        </div>
        <div className="community-hero-side">
          <div className="community-hero-join">
            <CommunityJoinButton community={community} />
          </div>
          {canViewPrivateContent ? (
            <div className="community-hero-meta">
              <div className="tag-row community-space-tags">
                {community.tags.map((tag) => (
                  <span key={tag} className="tag">
                    #{tag}
                  </span>
                ))}
              </div>
              <p className="community-started-line">
                Started by{" "}
                <PersonLink userId={community.founderId}>{founder.name}</PersonLink> ·{" "}
                {formatCommunityDate(community.createdAt)}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {canViewPrivateContent ? (
        <>
      {visibleTabs.length > 1 ? (
        <nav className="community-space-tabs" aria-label="Community sections">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              className={activeTab === tab.id ? "active" : ""}
              type="button"
              aria-current={activeTab === tab.id ? "page" : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      ) : null}

      <div
        className="community-tab-panel"
        hidden={activeTab !== "overview"}
        style={activeTab === "overview" ? undefined : { display: "none" }}
      >
          <section className="community-overview-panels">
            <div className="community-overview-main">
              <div className="panel community-overview-details">
                <p className="panel-label">Community details</p>
                <div className="community-detail-list">
                  <button
                    className="community-detail-link"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      peopleTriggerRef.current = event.currentTarget;
                      setPeopleList("members");
                    }}
                  >
                    <strong>{community.members.toLocaleString("en-US")}</strong>{" "}
                    {community.members === 1 ? "member" : "members"}
                  </button>
                  <button
                    className="community-detail-link"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      peopleTriggerRef.current = event.currentTarget;
                      setPeopleList("moderators");
                    }}
                  >
                    <strong>{moderators.length}</strong>{" "}
                    {moderators.length === 1 ? "moderator" : "moderators"}
                  </button>
                  <span>
                    <strong>{getCommunityVisibilityLabel(community.visibility)}</strong>{" "}
                    visibility
                  </span>
                  <span>
                    <strong>
                      {community.postingPolicy === "verified" ? "Verified members" : "Joined members"}
                    </strong>{" "}
                    can post
                  </span>
                </div>
              </div>

              <div className="panel">
                <div className="community-panel-heading">
                  <div>
                    <p className="panel-label">
                      {isAdmin ? "Latest announcement" : "Announcements"}
                    </p>
                    <h2>News from the admin</h2>
                  </div>
                  {isAdmin ? (
                    <button
                      className="community-panel-link"
                      type="button"
                      onClick={() => setActiveTab("announcements")}
                    >
                      View all
                    </button>
                  ) : null}
                </div>
                {overviewAnnouncements.length ? (
                  isAdmin ? (
                    <div className="community-announcement is-preview">
                      <p><LinkedText text={overviewAnnouncements[0].body} /></p>
                      <p className="community-announcement-meta">
                        <span>{formatCommunityDate(overviewAnnouncements[0].createdAt)}</span>
                      </p>
                    </div>
                  ) : (
                    <ul className="community-announcement-list is-overview">
                      {overviewAnnouncements.map((announcement) => (
                        <li className="community-announcement" key={announcement.id}>
                          <p><LinkedText text={announcement.body} /></p>
                          <p className="community-announcement-meta">
                            <span>{formatCommunityDate(announcement.createdAt)}</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  <p className="community-empty-copy">No announcements yet.</p>
                )}
              </div>
            </div>

            <div className="panel community-overview-aside">
              <div className="community-panel-heading">
                <div>
                  <p className="panel-label">
                    {isAdmin ? "Rules at a glance" : "Community rules"}
                  </p>
                  <h2>What this space expects</h2>
                </div>
                {isAdmin ? (
                  <button
                    className="community-panel-link"
                    type="button"
                    onClick={() => setActiveTab("rules")}
                  >
                    View all
                  </button>
                ) : null}
              </div>
              {overviewRules.length ? (
                <ol className="community-rule-preview">
                  {overviewRules.map((rule) => (
                    <li key={rule.id}><LinkedText text={rule.text} /></li>
                  ))}
                </ol>
              ) : (
                <p className="community-empty-copy">
                  No rules yet.{isAdmin ? " Add the first one in Rules." : ""}
                </p>
              )}
            </div>
          </section>

          <section className="community-feed" aria-label="Community posts">
            {canReadPosts ? (
              <>
                <div className="community-post-search">
                  <FeedSearch
                    inputRef={postSearchInputRef}
                    value={postSearchQuery}
                    onChange={setPostSearchQuery}
                    label={`Search posts in ${community.name}`}
                  />
                </div>
                {hasPostSearch ? (
                  <p className="sr-only" role="status">
                    {filteredCommunityPosts.length === 0
                      ? "No posts match your search."
                      : `${filteredCommunityPosts.length} ${filteredCommunityPosts.length === 1 ? "post matches" : "posts match"} your search.`}
                  </p>
                ) : null}
                {postingGate === "allowed" ? (
                  <PostComposer
                    idPrefix="community-composer"
                    resetKey={`${user?.id ?? "guest"}:${community.id}`}
                    avatar={viewer?.avatar ?? "NA"}
                    avatarImage={profileAvatarImage}
                    heading={`Post in ${community.name}`}
                    textareaLabel={`Write a post for ${community.name}`}
                    placeholder={`Share something with ${community.name}...`}
                    submitLabel="Post to community"
                    authorDisplayName={viewer?.displayName ?? profileDisplayName ?? user?.displayName ?? "Member"}
                    viewerVerified={user?.verified === true}
                    relatedPosts={communityTagSources}
                    lockedAudience={{ label: postingAudienceLabel }}
                    audienceNote={`${postingAudienceNote} Community posts do not appear on Discovery.`}
                    className="community-composer"
                    onSubmit={submitCommunityPost}
                  />
                ) : postingGate === "sign-in" ? (
                  <div className="community-post-gate community-composer-gate">
                    <p className="panel-label">Post in this community</p>
                    <p>
                      <Link href="/login">Sign in</Link> to share a post with {community.name}.
                    </p>
                  </div>
                ) : postingGate === "banned" ? (
                  <div className="community-post-gate community-composer-gate">
                    <p className="panel-label">Post in this community</p>
                    <p>You are banned from this community. You cannot post or interact with its posts.</p>
                  </div>
                ) : postingGate === "kicked" ? (
                  <div className="community-post-gate community-composer-gate">
                    <p className="panel-label">Post in this community</p>
                    <p>
                      You were kicked from this community. You can join again in{" "}
                      {formatCommunityKickRemainingTime(kickCooldownRemainingMs)}.
                    </p>
                  </div>
                ) : postingGate === "join" ? (
                  <div className="community-post-gate community-composer-gate">
                    <p className="panel-label">Post in this community</p>
                    <p>Join this community to share posts here.</p>
                    <CommunityJoinButton community={community} />
                  </div>
                ) : (
                  <div className="community-post-gate community-composer-gate">
                    <p className="panel-label">Verified accounts only</p>
                    <p>Verify your account to post in this community.</p>
                  </div>
                )}
                {filteredCommunityPosts.length ? (
                  <div className="feed-stack">
                    {filteredCommunityPosts.map((post) => (
                      <FeedPostCard
                        key={post.id}
                        post={post}
                        viewerId={user?.id}
                        viewerVerificationType={user?.verificationType ?? "standard"}
                        canRepost={false}
                        showCommunityBadge={false}
                        allowBlockedCommunityPost
                      />
                    ))}
                  </div>
                ) : (
                  <p className="community-empty-copy">
                    {hasPostSearch ? "No posts match your search." : "No posts yet."}
                  </p>
                )}
              </>
            ) : (
              <div className="community-post-gate">
                <p className="panel-label">Verified accounts only</p>
                <p>
                  Posts in this community are for verified accounts. Verify your account
                  to read them.
                </p>
              </div>
            )}
          </section>
      </div>

      {activeTab === "rules" && visibleTabIds.includes("rules") ? (
        <section className="panel community-tab-panel">
          <div className="community-panel-heading">
            <div>
              <p className="panel-label">Community rules</p>
              <h2>What this space expects</h2>
              <p className="muted">
                Rules keep the space useful and safe. The admin can change them at any
                time.
              </p>
            </div>
            {isAdmin ? <span className="community-tool-badge">Admin tools</span> : null}
          </div>

          {community.rules.length ? (
            <ol className="community-rule-list">
              {community.rules.map((rule, index) => (
                <li className="community-rule-item" key={rule.id}>
                  <span className="community-rule-number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <p><LinkedText text={rule.text} /></p>
                  {isAdmin ? (
                    <button
                      className="community-remove-button"
                      type="button"
                      aria-label={`Remove rule ${index + 1}`}
                      onClick={() => removeRule(community.slug, rule.id)}
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="community-empty-copy">
              No rules yet.{isAdmin ? " Add the first one below." : " The admin has not added rules yet."}
            </p>
          )}

          {isAdmin ? (
            <form className="community-inline-form" onSubmit={handleAddRule}>
              <label htmlFor="community-rule-input">Add a rule</label>
              <div className="community-inline-row">
                <input
                  id="community-rule-input"
                  value={ruleDraft}
                  maxLength={maxCommunityRuleLength}
                  placeholder="e.g. Ask before sharing someone's story"
                  onChange={(event) => setRuleDraft(event.target.value)}
                />
                <button
                  className="community-tool-button"
                  type="submit"
                  disabled={!ruleDraft.trim() || ruleLimitReached}
                >
                  Add rule
                </button>
              </div>
              <p className="community-field-hint">
                {community.rules.length}/{maxCommunityRules} rules. Keep each one short and
                clear.
              </p>
            </form>
          ) : null}
        </section>
      ) : null}

      {activeTab === "announcements" && visibleTabIds.includes("announcements") ? (
        <section className="panel community-tab-panel">
          <div className="community-panel-heading">
            <div>
              <p className="panel-label">Announcements</p>
              <h2>News for the community</h2>
              <p className="muted">
                Announcements stay here so people can catch up without scrolling the feed.
              </p>
            </div>
            {isAdmin ? <span className="community-tool-badge">Admin tools</span> : null}
          </div>

          {isAdmin ? (
            <form className="community-inline-form is-first" onSubmit={handleAddAnnouncement}>
              <label htmlFor="community-announcement-input">Post an announcement</label>
              <textarea
                id="community-announcement-input"
                value={announcementDraft}
                maxLength={maxCommunityAnnouncementLength}
                rows={3}
                placeholder="Share a change, an event, or something the community should know."
                onChange={(event) => setAnnouncementDraft(event.target.value)}
              />
              <div className="community-inline-row is-between">
                <span className="community-field-hint">
                  {announcementDraft.length}/{maxCommunityAnnouncementLength} characters
                </span>
                <button
                  className="community-tool-button"
                  type="submit"
                  disabled={!announcementDraft.trim() || announcementLimitReached}
                >
                  Post announcement
                </button>
              </div>
              <p className="community-field-hint">
                {announcements.length}/{maxCommunityAnnouncements} announcements. Remove an
                older one to post a new one when the list is full.
              </p>
            </form>
          ) : null}

          {announcements.length ? (
            <ul className="community-announcement-list">
              {announcements.map((announcement) => (
                <li className="community-announcement" key={announcement.id}>
                  <p><LinkedText text={announcement.body} /></p>
                  <div className="community-announcement-meta">
                    <span>Posted {formatCommunityDate(announcement.createdAt)}</span>
                    {isAdmin ? (
                      <button
                        className="community-remove-text"
                        type="button"
                        onClick={() => removeAnnouncement(community.slug, announcement.id)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="community-empty-copy">
              No announcements yet.
              {isAdmin ? " Post the first one above." : " The admin has not posted one yet."}
            </p>
          )}
        </section>
      ) : null}

      {activeTab === "settings" && visibleTabIds.includes("settings") ? (
        <div className="community-tab-panel">
          <section className="community-space-grid">
            <div className="panel">
              <p className="panel-label">Community settings</p>
              <h2 className="community-section-title">Who can find this community</h2>
              {isAdmin ? (
                <div className="community-settings-form">
                  <div className="community-setting">
                    <label htmlFor="community-setting-visibility">Visibility</label>
                    <select
                      id="community-setting-visibility"
                      value={community.visibility}
                      aria-describedby="community-setting-visibility-hint"
                      onChange={(event) =>
                        updateSettings(community.slug, {
                          visibility: event.target.value as CommunityVisibility
                        })
                      }
                    >
                      <option value="public">Public</option>
                      <option value="restricted">Verified Only</option>
                      <option value="private">Private</option>
                    </select>
                    <small id="community-setting-visibility-hint">
                      {visibilityHelp[community.visibility]}
                    </small>
                    {community.visibility === "private" ? (
                      <small>
                        Private communities are invite-only. Use the invitations section
                        below to invite people.
                      </small>
                    ) : null}
                  </div>

                  <p className="community-save-note">Changes save right away.</p>
                </div>
              ) : (
                <div className="community-detail-list">
                  <span>
                    <strong>{getCommunityVisibilityLabel(community.visibility)}</strong> visibility
                  </span>
                  <span className="community-field-hint">
                    {visibilityHelp[community.visibility]}
                  </span>
                  <span className="community-field-hint">
                    Only the admin can change this setting.
                  </span>
                </div>
              )}
            </div>

            <div className="panel">
              <p className="panel-label">
                {isAdmin ? "Admin permissions" : "Moderator permissions"}
              </p>
              <h2 className="community-section-title">Your controls</h2>
              <ul className="community-capability-list">
                {(isAdmin ? communityAdminCapabilities : communityModeratorCapabilities).map(
                  (capability) => (
                    <li key={capability}>
                      <span className="community-capability-check" aria-hidden="true">
                        ✓
                      </span>
                      {capability}
                    </li>
                  )
                )}
              </ul>
              <p className="community-save-note">
                {isAdmin ? (
                  "Every change applies at once for this browser."
                ) : (
                  <>
                    The admin is <PersonLink userId={community.founderId}>{founder.name}</PersonLink>.
                    Moderators can delete member posts and manage members.
                  </>
                )}
              </p>
            </div>
          </section>

          <section className="community-space-grid">
            <div className="panel">
              <p className="panel-label">Who runs this space</p>
              <h2 className="community-section-title">Admin and moderators</h2>
              <ul className="community-people-list">
                <li className="community-person">
                  <ProfileAvatar
                    className="community-person-avatar"
                    userId={community.founderId}
                    fallback={founder.avatar}
                    ariaHidden
                  />
                  <span className="community-person-copy">
                    <span className="community-person-name">
                      <PersonLink userId={community.founderId}>{founder.name}</PersonLink>
                      {founderIsViewer ? <span className="community-person-you">You</span> : null}
                    </span>
                    <small>Admin · started this community</small>
                  </span>
                  <span className="community-person-badge">Admin</span>
                </li>
                {moderators.map((moderator) => (
                  <li className="community-person" key={moderator.userId}>
                    <ProfileAvatar
                      className="community-person-avatar"
                      userId={moderator.userId}
                      fallback={moderator.avatar}
                      ariaHidden
                    />
                    <span className="community-person-copy">
                      <span className="community-person-name"><PersonLink userId={moderator.userId}>{moderator.name}</PersonLink></span>
                      <small>Moderator · trusted by the admin</small>
                    </span>
                    {isAdmin ? (
                      <button
                        className="community-remove-text"
                        type="button"
                        onClick={() => removeModerator(community.slug, moderator.userId)}
                      >
                        Remove
                      </button>
                    ) : (
                      <span className="community-person-badge is-soft">Moderator</span>
                    )}
                  </li>
                ))}
              </ul>
              {!moderators.length ? (
                <p className="community-field-hint">
                  No moderators yet. {isAdmin ? "Appoint someone you trust." : ""}
                </p>
              ) : null}
            </div>

            <div className="panel">
              <p className="panel-label">Appoint a moderator</p>
              {isAdmin ? (
                <form className="community-moderator-form" onSubmit={handleAddModerator}>
                  <p className="muted community-form-copy">
                    Moderators are trusted people you list for this space. You can remove
                    them at any time.
                  </p>
                  <label htmlFor="community-moderator-select">Choose a person</label>
                  <select
                    id="community-moderator-select"
                    value={moderatorChoice}
                    onChange={(event) => setModeratorChoice(event.target.value)}
                  >
                    <option value="">Select a person</option>
                    {moderatorCandidates.map((person) => (
                      <option key={person.userId} value={person.userId}>
                        {person.displayName}
                      </option>
                    ))}
                  </select>
                  <button
                    className="community-tool-button"
                    type="submit"
                    disabled={!moderatorChoice || community.moderatorIds.length >= maxCommunityModerators}
                  >
                    Make moderator
                  </button>
                  <p className="community-field-hint">
                    {community.moderatorIds.length}/{maxCommunityModerators} moderators.
                  </p>
                </form>
              ) : (
                <p className="muted community-form-copy">
                  Only the admin can appoint moderators. Moderators are trusted people
                  chosen by the admin.
                </p>
              )}
            </div>
          </section>

          {role === "admin" || role === "moderator" ? (
            <section className="community-space-grid">
              <div className="panel">
                <p className="panel-label">Member management</p>
                <h2 className="community-section-title">Members</h2>
                <p className="muted community-form-copy">
                  Kick someone to remove them from this community. They can join again
                  after 7 days. Ban someone to remove them and block them from joining,
                  posting, or interacting with posts.
                </p>
                {memberNotice ? (
                  <p className="community-field-hint" role="status" aria-live="polite">
                    {memberNotice}
                  </p>
                ) : null}
                <div className="community-member-search">
                  <label htmlFor="community-member-search">Search members</label>
                  <input
                    id="community-member-search"
                    type="search"
                    value={memberSearch}
                    placeholder="Search by name or username"
                    autoComplete="off"
                    aria-controls="community-member-list"
                    onChange={(event) => setMemberSearch(event.target.value)}
                  />
                  {memberSearch.trim() ? (
                    <p className="community-field-hint" role="status" aria-live="polite">
                      {filteredMemberPeople.length === 1
                        ? "1 member matches this search."
                        : `${filteredMemberPeople.length} members match this search.`}
                    </p>
                  ) : null}
                </div>
                {filteredMemberPeople.length ? (
                  <ul className="community-people-list" id="community-member-list">
                    {filteredMemberPeople.map((person) => {
                      const canModerate = Boolean(
                        user && canModerateCommunityMember(community, user.id, person.userId)
                      );
                      const roleLabel =
                        person.userId === community.founderId
                          ? "Admin"
                          : community.moderatorIds.includes(person.userId)
                            ? "Moderator"
                            : "Member";

                      return (
                        <li className="community-person" key={person.userId}>
                          <ProfileAvatar
                            className="community-person-avatar"
                            userId={person.userId}
                            fallback={person.avatar}
                            ariaHidden
                          />
                          <span className="community-person-copy">
                            <span className="community-person-name">
                              <PersonLink userId={person.userId}>{person.displayName}</PersonLink>
                              {person.userId === user?.id ? (
                                <span className="community-person-you">You</span>
                              ) : null}
                            </span>
                            <small>
                              @{person.username} · {roleLabel}
                            </small>
                          </span>
                          {canModerate ? (
                            <span className="community-member-actions">
                              <button
                                className="community-remove-text"
                                type="button"
                                aria-label={`Kick ${person.displayName} from ${community.name}`}
                                onClick={() =>
                                  setMemberActionTarget({ person, action: "kick" })
                                }
                              >
                                Kick
                              </button>
                              <button
                                className="community-ban-text"
                                type="button"
                                aria-label={`Ban ${person.displayName} from ${community.name}`}
                                onClick={() =>
                                  setMemberActionTarget({ person, action: "ban" })
                                }
                              >
                                Ban
                              </button>
                            </span>
                          ) : (
                            <span className="community-person-badge is-soft">{roleLabel}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="community-empty-copy">
                    {memberSearch.trim()
                      ? "No members match this search."
                      : "No members to show yet."}
                  </p>
                )}
              </div>

              <div className="panel">
                <p className="panel-label">Banned people</p>
                <h2 className="community-section-title">Banned from this community</h2>
                <p className="muted community-form-copy">
                  Banned people cannot see this community, join it, or interact with its
                  posts. Unban someone to let them join again.
                </p>
                {bannedPeople.length ? (
                  <ul className="community-people-list">
                    {bannedPeople.map((person) => {
                      const reason = getLatestBanReason(community, person.userId);
                      return (
                        <li className="community-person" key={person.userId}>
                          <ProfileAvatar
                            className="community-person-avatar"
                            userId={person.userId}
                            fallback={person.avatar}
                            ariaHidden
                          />
                          <span className="community-person-copy">
                            <span className="community-person-name">
                              <PersonLink userId={person.userId}>{person.displayName}</PersonLink>
                            </span>
                            <small>
                              @{person.username}
                              {reason ? (
                                <span className="community-ban-reason">Reason: {reason}</span>
                              ) : null}
                            </small>
                          </span>
                          {user && canModerateCommunityMember(community, user.id, person.userId) ? (
                            <button
                              className="community-remove-text"
                              type="button"
                              aria-label={`Unban ${person.displayName} from ${community.name}`}
                              onClick={() => handleUnbanMember(person)}
                            >
                              Unban
                            </button>
                          ) : (
                            <span className="community-person-badge is-soft">Banned</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="community-empty-copy">No one is banned from this community.</p>
                )}
              </div>
            </section>
          ) : null}

          {isAdmin ? (
            <section className="community-space-grid">
              <div className="panel">
                <p className="panel-label">Invitations</p>
                <h2 className="community-section-title">People invited to this space</h2>
                <p className="muted community-form-copy">
                  {community.visibility === "restricted"
                    ? "Invited people see this community in their directory. Verified Only communities still require a verified account to join."
                    : "Invited people get an invite to this community and can join it from their directory."}
                </p>
                {inviteNotice ? (
                  <p className="community-field-hint" role="status" aria-live="polite">
                    {inviteNotice}
                  </p>
                ) : null}
                {invitedPeople.length ? (
                  <ul className="community-people-list">
                    {invitedPeople.map((person) => {
                      const joined = hasJoined(person.userId, community.id);
                      return (
                        <li className="community-person" key={person.userId}>
                          <ProfileAvatar
                            className="community-person-avatar"
                            userId={person.userId}
                            fallback={person.avatar}
                            ariaHidden
                          />
                          <span className="community-person-copy">
                            <span className="community-person-name">
                              <PersonLink userId={person.userId}>@{person.username}</PersonLink>
                            </span>
                            <small>
                              {joined ? "Joined this community" : "Invite pending"}
                            </small>
                          </span>
                          <button
                            className="community-remove-text"
                            type="button"
                            aria-label={`Remove invite for @${person.username}`}
                            onClick={() => {
                              removeInvite(community.slug, person.userId);
                              setInviteNotice(`Invite removed for @${person.username}.`);
                            }}
                          >
                            Remove invite
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="community-empty-copy">
                    No invites yet. Invite someone by username.
                  </p>
                )}
              </div>

              <div className="panel">
                <p className="panel-label">Invite a member</p>
                <form className="community-inline-form" onSubmit={handleInviteMember}>
                  <p className="muted community-form-copy">
                    {community.visibility === "restricted"
                      ? "Enter the username of someone on Nativ, like @horizon. They will get an invite to this community. Verified Only communities still require a verified account to join."
                      : "Enter the username of someone on Nativ, like @horizon. They will get an invite to this community."}
                  </p>
                  <label htmlFor="community-invite-username">Username</label>
                  <div className="community-inline-row">
                    <input
                      id="community-invite-username"
                      type="text"
                      value={inviteUsername}
                      placeholder="@username"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-invalid={Boolean(inviteError)}
                      aria-describedby={
                        inviteError ? "community-invite-error" : "community-invite-hint"
                      }
                      onChange={(event) => {
                        setInviteUsername(event.target.value);
                        setInviteError("");
                        setInviteNotice("");
                      }}
                    />
                    <button
                      className="community-tool-button"
                      type="submit"
                      disabled={!inviteUsername.trim()}
                    >
                      Send invite
                    </button>
                  </div>
                  <p className="community-field-hint" id="community-invite-hint">
                    Use their username, not their display name. Invites stay here until you
                    remove them.
                  </p>
                  {inviteError ? (
                    <p
                      className="community-field-error"
                      id="community-invite-error"
                      role="alert"
                    >
                      {inviteError}
                    </p>
                  ) : null}
                </form>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
        </>
      ) : (
        <section className="panel community-missing-panel">
          <p className="eyebrow">Private community</p>
          <h2>This space is invite-only</h2>
          <p className="muted">
            Ask the admin for an invite. If you have an invite, sign in with the account
            that uses that username.
          </p>
          <Link className="primary-action" href="/communities">
            Browse communities
          </Link>
        </section>
      )}

      {activeTab === "audit" && visibleTabIds.includes("audit") ? (
        <section className="panel community-tab-panel">
          <div className="community-panel-heading">
            <div>
              <p className="panel-label">Audit log</p>
              <h2>Kick history and staff activity</h2>
              <p className="muted">
                Only admins and moderators can see this log. Kicks are saved in their
                own list with the time and reason. The newest entries are first.
              </p>
            </div>
          </div>

          <div className="community-audit-section">
            <div className="community-audit-section-heading">
              <div>
                <h3>Kick history</h3>
                <p className="muted">
                  Every kick is saved here with the time it happened and the reason.
                </p>
              </div>
              <span className="community-audit-count">
                {kickEntries.length} {kickEntries.length === 1 ? "kick" : "kicks"}
              </span>
            </div>
            {kickEntries.length ? (
              <ul className="community-audit-list">
                {kickEntries.map((entry) => {
                  const actor = resolveCommunityPerson(entry.actorId, viewer);
                  const target = resolveCommunityPerson(entry.targetUserId, viewer);

                  return (
                    <li className="community-audit-item" key={entry.id}>
                      <div className="community-audit-body">
                        <p className="community-audit-title">
                          <strong>{target.name}</strong> was kicked by{" "}
                          <strong>{actor.name}</strong>
                        </p>
                        <p className="community-audit-reason">
                          <strong>Time kicked:</strong>{" "}
                          <time dateTime={entry.createdAt}>
                            {formatCommunityDateTime(entry.createdAt)}
                          </time>
                        </p>
                        <p className="community-audit-reason">
                          <strong>Reason:</strong> {entry.reason || "No reason given"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="community-empty-copy">
                No kicks yet. Kicks appear here with the time and reason.
              </p>
            )}
          </div>

          <div className="community-audit-section">
            <div className="community-audit-section-heading">
              <div>
                <h3>Other staff activity</h3>
                <p className="muted">Deleted posts, bans, and unbans are listed here.</p>
              </div>
            </div>
            {otherAuditEntries.length ? (
              <ul className="community-audit-list">
                {otherAuditEntries.map((entry) => {
                  const actor = resolveCommunityPerson(entry.actorId, viewer);
                  const target = entry.targetUserId
                    ? resolveCommunityPerson(entry.targetUserId, viewer)
                    : null;
                  const targetName = target?.name ?? "a member";

                  return (
                    <li className="community-audit-item" key={entry.id}>
                      <div className="community-audit-body">
                        <p className="community-audit-title">
                          {entry.action === "post-deleted" ? (
                            <>
                              <strong>{actor.name}</strong> deleted a post by{" "}
                              <strong>{targetName}</strong>
                            </>
                          ) : entry.action === "member-banned" ? (
                            <>
                              <strong>{actor.name}</strong> banned{" "}
                              <strong>{targetName}</strong>
                            </>
                          ) : (
                            <>
                              <strong>{actor.name}</strong> unbanned{" "}
                              <strong>{targetName}</strong>
                            </>
                          )}
                        </p>
                        {entry.action === "post-deleted" && entry.postPreview ? (
                          <p className="community-audit-preview">“{entry.postPreview}”</p>
                        ) : null}
                        {entry.reason ? (
                          <p className="community-audit-reason">
                            <strong>Reason:</strong> {entry.reason}
                          </p>
                        ) : null}
                      </div>
                      <time className="community-audit-time" dateTime={entry.createdAt}>
                        {formatCommunityDateTime(entry.createdAt)}
                      </time>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="community-empty-copy">
                No other staff activity yet. Deleted posts, bans, and unbans appear here.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {peopleList ? (
        <PeopleDialog
          title={peopleList === "members" ? "Members" : "Admin and moderators"}
          countLabel={
            peopleList === "members"
              ? `${community.members.toLocaleString("en-US")} ${
                  community.members === 1 ? "member" : "members"
                }`
              : formatModeratorCountLabel(moderators.length, Boolean(community.founderId))
          }
          people={peopleList === "members" ? memberPeople : leadershipPeople}
          roleById={
            peopleList === "moderators" && community.founderId
              ? { [community.founderId]: "Admin" }
              : undefined
          }
          viewerId={user?.id ?? null}
          viewerNameColor={profileNameColorStyles[nameColor]}
          viewerNameColorClassName={getProfileNameColorClassName(nameColor)}
          emptyMessage={
            peopleList === "members"
              ? "No members to show yet."
              : "No moderators yet."
          }
          note={
            peopleList === "members"
              ? "Showing the demo members for this space. The full list is not loaded in the preview."
              : "The admin started this space. Moderators are trusted people chosen by the admin."
          }
          onClose={closePeopleList}
        />
      ) : null}

      {memberActionTarget ? (
        <CommunityMemberActionDialog
          communityName={community.name}
          target={memberActionTarget.person}
          initialAction={memberActionTarget.action}
          onClose={() => setMemberActionTarget(null)}
          onConfirm={(action, reason) => {
            const person = memberActionTarget.person;
            if (action === "kick") {
              handleKickMember(person, reason);
            } else {
              handleBanMember(person, reason);
            }
          }}
        />
      ) : null}
    </div>
  );
}
