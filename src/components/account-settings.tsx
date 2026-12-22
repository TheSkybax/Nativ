"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useBlocks } from "@/components/block-provider";
import { useFollow } from "@/components/follow-provider";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { VerifiedSeal } from "@/components/verified-seal";
import { ProfileAvatar } from "@/components/profile-avatar";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { PersonLink } from "@/components/person-link";
import {
  getAccountNameMode,
  getLastNameInitial,
  getPublicDisplayName,
  isValidFullLastName,
  normalizeAccountNameSettings,
  resolveAccountNameSettings,
  validateAccountNameSettings,
  type AccountNameSettings,
  type AccountNameErrors,
  type LastNameStyle
} from "@/lib/account-settings";
import {
  getProfileConnections,
  toConnectionViewer
} from "@/lib/profile-connections";
import { readCreatedAccounts } from "@/lib/account-creation";
import { demoPeople } from "@/lib/demo-people";
import { isFounderAdmin } from "@/lib/founder-admin";
import { getWarningsForAccount, isSiteModerator } from "@/lib/site-moderation";
import { getVerificationBadgeTitle } from "@/lib/verification";
import { AccountStanding } from "./account-standing";
import { AdFreePanel } from "./ad-free-panel";
import { IdentityVerificationPanel } from "./identity-verification-panel";
import { useSiteModeration } from "./use-site-moderation";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * Account settings need the browser session. The export prerenders the
 * signed-out gate, then the saved browser session opens the settings form.
 */
export function AccountSettingsSession() {
  const { user, ready } = useAuth();
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );

  if (!hydrated || !ready || !user) {
    return (
      <div className="profile-gate">
        <SignInPrompt
          eyebrow="Account settings"
          title="Sign in to open account settings"
          description="Name settings belong to your account. Sign in to choose how your name appears on Nativ."
          nextPath="/settings#ad-free"
        />
      </div>
    );
  }

  return <AccountSettings key={user.id} />;
}

function AccountSettings() {
  const { user } = useAuth();
  const { moderatorIds, warnings } = useSiteModeration();
  const { followedUserIds } = useFollow();
  const { blockedPairs, blockedUserIds, unblockUser } = useBlocks();
  const blockedSectionRef = useRef<HTMLElement | null>(null);
  const { accountNameSettings, saveAccountNameSettings } = useProfileAppearance();
  const [draft, setDraft] = useState<AccountNameSettings | null>(accountNameSettings);
  const [attempted, setAttempted] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [blockedNotice, setBlockedNotice] = useState("");

  // The provider loads any saved browser choice after mount and replaces the
  // settings object after a save. Keep the form in step with that choice.
  useEffect(() => {
    setDraft(accountNameSettings);
  }, [accountNameSettings]);

  if (!user || !accountNameSettings || !draft) {
    return null;
  }

  const currentUser = user;
  const currentDraft = draft;
  const accountWarnings = getWarningsForAccount(warnings, currentUser.id);
  const mode = getAccountNameMode(currentUser);
  const errors: AccountNameErrors = validateAccountNameSettings(currentDraft);
  const hasErrors = Object.keys(errors).length > 0;
  const previewName = getPublicDisplayName(currentUser, currentDraft);
  const canShowFullLastName =
    currentDraft.mode === "person" && isValidFullLastName(currentDraft.lastName);
  const sealVariant = currentUser.verificationType ?? "standard";
  const followerCount = getProfileConnections({
    targetId: currentUser.id,
    viewer: toConnectionViewer(currentUser),
    followedUserIds,
    blocks: blockedPairs
  }).followers.length;
  const knownPeople = new Map<
    string,
    { userId: string; displayName: string; username: string; avatar: string }
  >();
  for (const person of demoPeople) {
    knownPeople.set(person.userId, {
      userId: person.userId,
      displayName: person.displayName,
      username: person.username,
      avatar: person.avatar
    });
  }
  for (const created of Object.values(readCreatedAccounts())) {
    const id = `demo-${created.username}`;
    if (!knownPeople.has(id)) {
      knownPeople.set(id, {
        userId: id,
        displayName: created.displayName,
        username: created.username,
        avatar: created.displayName.slice(0, 2).toUpperCase() || "NA"
      });
    }
  }
  const blockedPeople = blockedUserIds.map(
    (id) =>
      knownPeople.get(id) ?? {
        userId: id,
        displayName: "Nativ member",
        username: id.replace(/^demo-/, ""),
        avatar: "NA"
      }
  );

  function updateDraft(next: AccountNameSettings) {
    setDraft(next);
    setSavedMessage("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);

    if (hasErrors) {
      setSavedMessage("");
      return;
    }

    const normalized = normalizeAccountNameSettings(
      resolveAccountNameSettings(currentUser, currentDraft)
    );
    saveAccountNameSettings(normalized);
    setDraft(normalized);
    setAttempted(false);
    setSavedMessage(`Saved. Your public name is now ${getPublicDisplayName(currentUser, normalized)}.`);
  }

  function changeLastNameStyle(lastNameStyle: LastNameStyle) {
    if (currentDraft.mode !== "person") {
      return;
    }

    updateDraft({ ...currentDraft, lastNameStyle });
  }

  return (
    <div className="profile-page account-settings-page">
      <Link className="back-link account-settings-back-link" href="/profile">
        ← Back to profile
      </Link>

      <AccountStanding warnings={accountWarnings} />

      <section className="panel account-settings-panel">
        <p className="eyebrow">Account settings</p>
        <h1>How your name appears</h1>
        <p className="account-settings-intro">
          Your badge shows what kind of verified account you have. It also sets
          the name rules for your profile and posts.
        </p>

        <div className="account-settings-identity">
          <ProfileAvatar className="avatar" userId={user.id} fallback={user.avatar} />
          <div>
            <strong><PersonLink userId={user.id}>{previewName}</PersonLink></strong>
            {mode !== "member" ? (
              <VerifiedSeal
                className="profile-verified-seal"
                variant={sealVariant}
                userId={user.id}
              />
            ) : null}
            <p className="muted">@{user.username} · {user.email}</p>
            <p className="muted account-settings-username-rule">Usernames cannot be changed.</p>
          </div>
        </div>

        <form className="account-settings-form" onSubmit={handleSubmit} noValidate>
          {draft.mode === "person" ? (
            <>
              <div className="account-settings-rule-note">
                <VerifiedSeal
                  className="profile-verified-seal"
                  variant={sealVariant}
                  userId={user.id}
                />
                <div>
                  <strong>{getVerificationBadgeTitle(sealVariant)}</strong>
                  <p>
                    {sealVariant === "founder"
                      ? "Founder accounts use a real name. Your name is locked, but you can choose whether your last name shows in full or as an initial."
                      : "Blue verified badges confirm a real person. Your name is locked, but you can choose whether your last name shows in full or as an initial."}
                  </p>
                </div>
              </div>

              <dl className="account-settings-locked-name">
                <div>
                  <dt>First name</dt>
                  <dd>{draft.firstName}</dd>
                </div>
                <div>
                  <dt>Last name</dt>
                  <dd>{draft.lastName}</dd>
                </div>
              </dl>
              <p className="account-settings-hint">
                Verified accounts cannot change their name.
              </p>

              <fieldset className="account-settings-choice">
                <legend>Show last name as</legend>
                <label className={draft.lastNameStyle === "full" ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="lastNameStyle"
                    value="full"
                    checked={draft.lastNameStyle === "full"}
                    disabled={!canShowFullLastName}
                    onChange={() => changeLastNameStyle("full")}
                  />
                  <span>
                    <strong>Full last name</strong>
                    <small>Shows your whole last name.</small>
                  </span>
                </label>
                <label className={draft.lastNameStyle === "initial" ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="lastNameStyle"
                    value="initial"
                    checked={draft.lastNameStyle === "initial"}
                    onChange={() => changeLastNameStyle("initial")}
                  />
                  <span>
                    <strong>Last initial only</strong>
                    <small>
                      Shows the first letter and a period{draft.lastName
                        ? `, like ${getLastNameInitial(draft.lastName)}.`
                        : "."}
                    </small>
                  </span>
                </label>
              </fieldset>
            </>
          ) : null}

          {draft.mode === "creator" ? (
            <>
              <div className="account-settings-rule-note">
                <VerifiedSeal
                  className="profile-verified-seal"
                  variant="creator"
                  userId={user.id}
                />
                <div>
                  <strong>{getVerificationBadgeTitle("creator")}</strong>
                  <p>
                    Green verified badges mark Verified Creators. Verified
                    Creators have a large following and have earned the right
                    to keep a pseudonym.
                  </p>
                  <p className="account-settings-followers">
                    {followerCount.toLocaleString("en-US")} followers
                  </p>
                </div>
              </div>

              <dl className="account-settings-locked-name">
                <div>
                  <dt>Creator name</dt>
                  <dd><PersonLink userId={user.id}>{draft.displayName}</PersonLink></dd>
                </div>
              </dl>
              <p className="account-settings-hint">
                Verified accounts cannot change their name.
              </p>
            </>
          ) : null}

          {draft.mode === "member" ? (
            <>
              <div className="account-settings-rule-note">
                <div>
                  <strong>Unverified account</strong>
                  <p>
                    You can use a pseudonym now. If your account is verified as
                    a person, it must use a first name with a full last name or
                    last initial.
                  </p>
                </div>
              </div>

              <label className="account-settings-field" htmlFor="account-display-name">
                Display name
                <input
                  id="account-display-name"
                  name="displayName"
                  type="text"
                  maxLength={50}
                  value={draft.displayName}
                  aria-invalid={Boolean(attempted && errors.displayName)}
                  aria-describedby={attempted && errors.displayName
                    ? "account-display-name-hint account-display-name-error"
                    : "account-display-name-hint"}
                  onChange={(event) => updateDraft({ mode: "member", displayName: event.target.value })}
                />
                <span className="account-settings-hint" id="account-display-name-hint">
                  You can change your display name only until you verify your account.
                </span>
              </label>
              {attempted && errors.displayName ? (
                <p className="account-settings-error" id="account-display-name-error" role="alert">
                  {errors.displayName}
                </p>
              ) : null}
            </>
          ) : null}

          <div className="account-settings-preview" aria-live="polite">
            <span>Public name preview</span>
            <strong>
              <PersonLink userId={user.id}>{previewName}</PersonLink>
              {mode !== "member" ? (
                <VerifiedSeal
                  className="profile-verified-seal"
                  variant={sealVariant}
                  userId={user.id}
                />
              ) : null}
            </strong>
            {mode === "person" ? (
              <span className="account-settings-preview-role">
                {getVerificationBadgeTitle(sealVariant)}
              </span>
            ) : null}
          </div>

          {attempted && hasErrors ? (
            <p className="account-settings-error" role="alert">
              Check the highlighted fields and try again.
            </p>
          ) : null}

          <div className="account-settings-actions">
            {mode !== "creator" ? (
              <button className="primary-action" type="submit">
                {mode === "person" ? "Save choice" : "Save name"}
              </button>
            ) : null}
            <Link className="account-settings-profile-link" href="/profile">
              Back to profile
            </Link>
          </div>
          {savedMessage ? (
            <p className="account-settings-saved" role="status">{savedMessage}</p>
          ) : null}
        </form>
      </section>

      {isFounderAdmin(currentUser) ? (
        <section className="panel founder-admin-entry" aria-labelledby="founder-admin-entry-heading">
          <p className="eyebrow">Founder tools</p>
          <h2 id="founder-admin-entry-heading">Admin</h2>
          <p>
            Give Founder badges, assign Site Moderators, manage warnings and
            bans, and manage the ad rotation. Only the primary founder account
            can open this area.
          </p>
          <Link className="primary-action founder-admin-entry-link founder-admin-link" href="/admin">
            Admin
          </Link>
        </section>
      ) : null}

      {isSiteModerator(currentUser, moderatorIds) ? (
        <section className="panel founder-admin-entry" aria-labelledby="moderator-entry-heading">
          <p className="eyebrow">Site Moderator</p>
          <h2 id="moderator-entry-heading">Moderator</h2>
          <p>
            Give warnings to accounts and ban them from Nativ. This role does
            not change how your profile looks.
          </p>
          <Link className="primary-action founder-admin-entry-link site-moderator-link" href="/moderator">
            Moderator
          </Link>
        </section>
      ) : null}

      <IdentityVerificationPanel />

      <AdFreePanel />

      <section
        ref={blockedSectionRef}
        className="panel account-settings-blocked"
        aria-labelledby="blocked-accounts-heading"
        tabIndex={-1}
      >
        <div className="account-settings-blocked-head">
          <div>
            <p className="eyebrow">Privacy</p>
            <h2 id="blocked-accounts-heading">Blocked accounts</h2>
            <p className="muted account-settings-blocked-intro">
              Blocked people cannot see your posts, comments, or profile. You
              cannot see theirs, send them mail, or follow each other.
            </p>
          </div>
          {blockedPeople.length > 0 ? (
            <span className="blocked-count">
              {blockedPeople.length} blocked
            </span>
          ) : null}
        </div>

        {blockedPeople.length > 0 ? (
          <ul className="blocked-list" aria-label="Blocked accounts">
            {blockedPeople.map((person) => (
              <li key={person.userId} className="blocked-row">
                <ProfileAvatar
                  className="avatar blocked-avatar"
                  userId={person.userId}
                  fallback={person.avatar}
                />
                <span className="blocked-person">
                  <strong>
                    <PersonLink userId={person.userId}>{person.displayName}</PersonLink>
                  </strong>
                  <span className="blocked-username">@{person.username}</span>
                </span>
                <button
                  className="blocked-unblock-button"
                  type="button"
                  aria-label={`Unblock ${person.displayName}`}
                  onClick={() => {
                    unblockUser(person.userId);
                    setBlockedNotice(
                      person.displayName.endsWith(".")
                        ? `Unblocked ${person.displayName}`
                        : `Unblocked ${person.displayName}.`
                    );
                    window.requestAnimationFrame(() =>
                      blockedSectionRef.current?.focus()
                    );
                  }}
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="blocked-empty">
            You have not blocked anyone. Open a profile and choose Block to
            block someone.
          </p>
        )}
        {blockedNotice ? (
          <p className="account-settings-saved" role="status">
            {blockedNotice}
          </p>
        ) : null}
      </section>

      <section className="panel account-settings-guide" aria-labelledby="verification-guide-heading">
        <h2 id="verification-guide-heading">How verification badges work</h2>
        <ul>
          <li>
            <VerifiedSeal className="account-settings-seal" variant="standard" />
            <div>
              <strong>Blue badge: {getVerificationBadgeTitle("standard")}</strong>
              <span>Confirms a real person with a first name and a full last name or last initial.</span>
            </div>
          </li>
          <li>
            <VerifiedSeal className="account-settings-seal" variant="creator" />
            <div>
              <strong>Green badge: {getVerificationBadgeTitle("creator")}</strong>
              <span>Recognizes a creator with a large following who has earned the right to keep a pseudonym.</span>
            </div>
          </li>
          <li>
            <VerifiedSeal className="account-settings-seal" variant="founder" />
            <div>
              <strong>Gold badge: {getVerificationBadgeTitle("founder")}</strong>
              <span>Marks a founder account.</span>
            </div>
          </li>
        </ul>
      </section>
    </div>
  );
}
