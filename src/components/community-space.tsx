"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { CommunityVisibility } from "@/lib/community-rules";
import { buildSession } from "@/lib/auth-session";
import {
  communityAdminCapabilities,
  communityVisitorCapabilities,
  getCommunityInviteError,
  getCommunityPostingPolicyLabel,
  getCommunityVisibilityLabel,
  getCommunityViewerRole,
  maxCommunityAnnouncementLength,
  maxCommunityAnnouncements,
  maxCommunityInvites,
  maxCommunityModerators,
  maxCommunityRuleLength,
  maxCommunityRules
} from "@/lib/community-admin";
import { demoPeople } from "@/lib/demo-people";
import { useAuth } from "./auth-provider";
import { CommunityJoinButton } from "./community-join-button";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";

type CommunityTab = "overview" | "rules" | "announcements" | "moderators" | "invites" | "settings";

const communityTabs: ReadonlyArray<{ id: CommunityTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "rules", label: "Rules" },
  { id: "announcements", label: "Announcements" },
  { id: "moderators", label: "Moderators" },
  { id: "invites", label: "Invites" },
  { id: "settings", label: "Settings" }
];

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
    return { name: person.displayName, avatar: person.avatar };
  }

  if (viewer?.id === userId) {
    return { name: viewer.displayName, avatar: viewer.avatar };
  }

  return {
    name: "Community member",
    avatar: getInitials(userId.replace(/^demo-/, "").replace(/-/g, " "))
  };
}

export function CommunitySpace({ slug }: { slug: string }) {
  const { communities, ready, addRule, removeRule, addAnnouncement, removeAnnouncement, addModerator, removeModerator, inviteMember, removeInvite, updateSettings } =
    useCommunityStore();
  const { hasJoined, joinedIds } = useCommunityMembership();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<CommunityTab>("overview");
  const [ruleDraft, setRuleDraft] = useState("");
  const [announcementDraft, setAnnouncementDraft] = useState("");
  const [moderatorChoice, setModeratorChoice] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteNotice, setInviteNotice] = useState("");

  const community = communities.find((entry) => entry.slug === slug);
  const role = getCommunityViewerRole(
    community ?? { founderId: "", moderatorIds: [] },
    user?.id ?? null
  );
  const isAdmin = role === "admin";
  const canManageInvites = Boolean(
    community && isAdmin && community.visibility === "private"
  );
  const viewer = user ? { id: user.id, displayName: user.displayName, avatar: user.avatar } : null;

  const announcements = useMemo(
    () =>
      community
        ? [...community.announcements].sort(
            (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt)
          )
        : [],
    [community]
  );

  const moderatorCandidates = useMemo(() => {
    if (!community) {
      return [];
    }

    const excluded = new Set([community.founderId, ...community.moderatorIds]);
    return demoPeople
      .filter((person) => !excluded.has(person.userId))
      .sort((first, second) => first.displayName.localeCompare(second.displayName));
  }, [community]);

  const invitedPeople = useMemo(
    () =>
      community
        ? [...community.invites]
            .sort(
              (first, second) => Date.parse(second.invitedAt) - Date.parse(first.invitedAt)
            )
            .map((invite) => {
              const person = buildSession(invite.email);
              return {
                ...invite,
                name: person.displayName,
                avatar: person.avatar
              };
            })
        : [],
    [community]
  );

  useEffect(() => {
    if (activeTab === "invites" && !canManageInvites) {
      setActiveTab("overview");
    }
  }, [activeTab, canManageInvites]);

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
  const visibleTabs = communityTabs.filter(
    (tab) => tab.id !== "invites" || canManageInvites
  );
  const latestAnnouncement = announcements[0];
  const postingLabel = getCommunityPostingPolicyLabel(community.postingPolicy);
  const ruleLimitReached = community.rules.length >= maxCommunityRules;
  const announcementLimitReached = announcements.length >= maxCommunityAnnouncements;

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

    const error = getCommunityInviteError(community, inviteEmail);
    if (error) {
      setInviteError(error);
      return;
    }

    const invitedEmail = inviteEmail.trim();
    inviteMember(community.slug, inviteEmail);
    setInviteEmail("");
    setInviteError("");
    setInviteNotice(`Invite sent to ${invitedEmail}.`);
  }

  return (
    <div className="community-space-page">
      <section className="community-space-hero">
        <Link className="back-link" href="/communities">
          ← Communities
        </Link>
        <div className="community-space-icon">{community.name.slice(0, 2).toUpperCase()}</div>
        <div>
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
            {canViewPrivateContent
              ? community.description
              : "This private community is invite-only. Ask the admin for an invite."}
          </p>
        </div>
        <CommunityJoinButton community={community} />
      </section>

      {canViewPrivateContent ? (
        <>
      {isAdmin ? (
        <div className="community-admin-banner">
          <div>
            <p className="eyebrow">You run this space</p>
            <p>
              Set the rules, post announcements, appoint moderators, invite members to
              private spaces, and choose who can take part.
            </p>
          </div>
          <button
            className="community-tool-button"
            type="button"
            onClick={() => setActiveTab("settings")}
          >
            Manage this space
          </button>
        </div>
      ) : null}

      <nav className="community-space-tabs" aria-label="Community sections">
        {visibleTabs.map((tab) => {
          const count =
            tab.id === "rules"
              ? community.rules.length
              : tab.id === "announcements"
                ? announcements.length
                : tab.id === "moderators"
                  ? moderators.length
                  : tab.id === "invites"
                    ? community.invites.length
                    : 0;

          return (
            <button
              key={tab.id}
              className={activeTab === tab.id ? "active" : ""}
              type="button"
              aria-current={activeTab === tab.id ? "page" : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              {count ? <span className="community-tab-count">{count}</span> : null}
            </button>
          );
        })}
      </nav>

      {activeTab === "overview" ? (
        <div className="community-tab-panel">
          <section className="community-space-grid">
            <div className="panel">
              <p className="panel-label">About this space</p>
              <p className="community-about-copy">{community.description}</p>
              <div className="tag-row">
                {community.tags.map((tag) => (
                  <span key={tag} className="tag">
                    #{tag}
                  </span>
                ))}
              </div>
              <p className="community-started-line">
                Started by {founder.name} · {formatCommunityDate(community.createdAt)}
              </p>
            </div>
            <div className="panel">
              <p className="panel-label">Community details</p>
              <div className="community-detail-list">
                <span>
                  <strong>{community.members.toLocaleString("en-US")}</strong>{" "}
                  {community.members === 1 ? "member" : "members"}
                </span>
                <span>
                  <strong>{moderators.length}</strong>{" "}
                  {moderators.length === 1 ? "moderator" : "moderators"}
                </span>
                <span>
                  <strong>{getCommunityVisibilityLabel(community.visibility)}</strong> visibility
                </span>
                <span>
                  <strong>{postingLabel}</strong> can post
                </span>
              </div>
            </div>
          </section>

          <section className="community-space-grid community-overview-secondary">
            <div className="panel">
              <div className="community-panel-heading">
                <div>
                  <p className="panel-label">Rules at a glance</p>
                  <h2>What this space expects</h2>
                </div>
                <button
                  className="community-panel-link"
                  type="button"
                  onClick={() => setActiveTab("rules")}
                >
                  View all
                </button>
              </div>
              {community.rules.length ? (
                <ol className="community-rule-preview">
                  {community.rules.slice(0, 3).map((rule) => (
                    <li key={rule.id}>{rule.text}</li>
                  ))}
                </ol>
              ) : (
                <p className="community-empty-copy">
                  No rules yet.{isAdmin ? " Add the first one in Rules." : ""}
                </p>
              )}
            </div>

            <div className="panel">
              <div className="community-panel-heading">
                <div>
                  <p className="panel-label">Latest announcement</p>
                  <h2>News from the admin</h2>
                </div>
                <button
                  className="community-panel-link"
                  type="button"
                  onClick={() => setActiveTab("announcements")}
                >
                  View all
                </button>
              </div>
              {latestAnnouncement ? (
                <div className="community-announcement is-preview">
                  <p>{latestAnnouncement.body}</p>
                  <p className="community-announcement-meta">
                    <span>{formatCommunityDate(latestAnnouncement.createdAt)}</span>
                  </p>
                </div>
              ) : (
                <p className="community-empty-copy">No announcements yet.</p>
              )}
            </div>
          </section>
        </div>
      ) : null}

      {activeTab === "rules" ? (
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
                  <p>{rule.text}</p>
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

      {activeTab === "announcements" ? (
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
                  <p>{announcement.body}</p>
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

      {activeTab === "moderators" ? (
        <div className="community-tab-panel">
          <section className="community-space-grid">
            <div className="panel">
              <p className="panel-label">Who runs this space</p>
              <h2 className="community-section-title">Admin and moderators</h2>
              <ul className="community-people-list">
                <li className="community-person">
                  <span className="community-person-avatar" aria-hidden="true">
                    {founder.avatar}
                  </span>
                  <span className="community-person-copy">
                    <span className="community-person-name">
                      {founder.name}
                      {founderIsViewer ? <span className="community-person-you">You</span> : null}
                    </span>
                    <small>Admin · started this community</small>
                  </span>
                  <span className="community-person-badge">Admin</span>
                </li>
                {moderators.map((moderator) => (
                  <li className="community-person" key={moderator.userId}>
                    <span className="community-person-avatar" aria-hidden="true">
                      {moderator.avatar}
                    </span>
                    <span className="community-person-copy">
                      <span className="community-person-name">{moderator.name}</span>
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

          <section className="panel community-permissions-panel">
            <p className="panel-label">Admin permissions</p>
            <h2 className="community-section-title">
              {isAdmin ? "You can run this space" : "What the admin can do"}
            </h2>
            <ul className="community-capability-list">
              {(isAdmin ? communityAdminCapabilities : communityVisitorCapabilities).map(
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
          </section>
        </div>
      ) : null}

      {activeTab === "invites" && canManageInvites ? (
        <div className="community-tab-panel">
          <section className="community-space-grid">
            <div className="panel">
              <p className="panel-label">Invites</p>
              <h2 className="community-section-title">People invited to this space</h2>
              <p className="muted community-form-copy">
                Private communities are invite-only. Invited people can find this
                community and join it.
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
                        <span className="community-person-avatar" aria-hidden="true">
                          {person.avatar}
                        </span>
                        <span className="community-person-copy">
                          <span className="community-person-name">{person.name}</span>
                          <small>
                            {person.email} ·{" "}
                            {joined ? "Joined this community" : "Invite pending"}
                          </small>
                        </span>
                        <button
                          className="community-remove-text"
                          type="button"
                          aria-label={`Remove invite for ${person.email}`}
                          onClick={() => {
                            removeInvite(community.slug, person.userId);
                            setInviteNotice(`Invite removed for ${person.email}.`);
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
                  No invites yet. Invite the first person.
                </p>
              )}
            </div>

            <div className="panel">
              <p className="panel-label">Invite a member</p>
              <form className="community-inline-form" onSubmit={handleInviteMember}>
                  <p className="muted community-form-copy">
                    Enter the email they use to sign in. They will see this private
                    community in their directory and can join it.
                  </p>
                  <label htmlFor="community-invite-email">Email address</label>
                  <div className="community-inline-row">
                    <input
                      id="community-invite-email"
                      type="email"
                      value={inviteEmail}
                      placeholder="name@example.com"
                      aria-invalid={Boolean(inviteError)}
                      aria-describedby={
                        inviteError ? "community-invite-error" : "community-invite-hint"
                      }
                      onChange={(event) => {
                        setInviteEmail(event.target.value);
                        setInviteError("");
                        setInviteNotice("");
                      }}
                    />
                    <button
                      className="community-tool-button"
                      type="submit"
                      disabled={
                        !inviteEmail.trim() ||
                        community.invites.length >= maxCommunityInvites
                      }
                    >
                      Send invite
                    </button>
                  </div>
                  <p className="community-field-hint" id="community-invite-hint">
                    {community.invites.length}/{maxCommunityInvites} invites. Invites stay
                    here until you remove them.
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
        </div>
      ) : null}

      {activeTab === "settings" ? (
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
                        Private communities are invite-only. Use the Invites tab to invite
                        people.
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

            <div className="panel community-permissions-panel">
              <p className="panel-label">Admin permissions</p>
              <h2 className="community-section-title">
                {isAdmin ? "Your controls" : "How this space is run"}
              </h2>
              <ul className="community-capability-list">
                {(isAdmin ? communityAdminCapabilities : communityVisitorCapabilities).map(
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
                {isAdmin
                  ? "Every change applies at once for this browser."
                  : `The admin is ${founder.name}.`}
              </p>
            </div>
          </section>
        </div>
      ) : null}
        </>
      ) : (
        <section className="panel community-missing-panel">
          <p className="eyebrow">Private community</p>
          <h2>This space is invite-only</h2>
          <p className="muted">
            Ask the admin for an invite. If you have an invite, sign in with the email
            that received it.
          </p>
          <Link className="primary-action" href="/communities">
            Browse communities
          </Link>
        </section>
      )}

    </div>
  );
}
