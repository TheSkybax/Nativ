"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AdRotationSection } from "./ad-rotation-section";
import { BanAppealsSection } from "./ban-appeals-section";
import { ModerationPanel } from "./moderation-panel";
import { ProfileAvatar } from "./profile-avatar";
import { VerifiedSeal } from "./verified-seal";
import { useFounderGrantIds } from "./use-founder-grants";
import { useSiteModeration } from "./use-site-moderation";
import {
  ACCOUNT_FIRST_SEEN_STORAGE_KEY,
  CREATED_ACCOUNTS_STORAGE_KEY,
  readAccountFirstSeenMap,
  readCreatedAccounts,
  type AccountFirstSeenMap,
  type CreatedAccountMap
} from "@/lib/account-creation";
import type { AuthSession } from "@/lib/auth-session";
import {
  getAdminAccounts,
  setFounderBadgeGrant,
  type AdminAccountRecord
} from "@/lib/founder-admin";
import {
  isSiteModerator,
  setSiteModeratorRole
} from "@/lib/site-moderation";
import { getVerificationBadgeTitle } from "@/lib/verification";

function getAccountSealVariant(account: AdminAccountRecord) {
  if (account.hasFounderBadge) {
    return "founder" as const;
  }
  if (account.baseVerified) {
    return account.baseVerificationType ?? ("standard" as const);
  }
  return null;
}

function getAccountStatus(account: AdminAccountRecord) {
  if (account.isPrimaryFounder) {
    return "Primary founder";
  }
  if (account.founderGranted) {
    return "Founder badge given";
  }
  if (account.baseVerified) {
    return getVerificationBadgeTitle(account.baseVerificationType ?? "standard");
  }
  return "Unverified";
}

function getSourceLabel(source: AdminAccountRecord["source"]) {
  switch (source) {
    case "demo":
      return "Demo account";
    case "created":
      return "Created in this browser";
    case "local":
      return "Signed in on this browser";
  }
}

export function FounderAdminPage({ user }: { user: AuthSession }) {
  const grantIds = useFounderGrantIds();
  const { moderatorIds, warnings, bans, appeals } = useSiteModeration();
  const [createdAccounts, setCreatedAccounts] = useState<CreatedAccountMap>(
    () => readCreatedAccounts()
  );
  const [firstSeen, setFirstSeen] = useState<AccountFirstSeenMap>(() =>
    readAccountFirstSeenMap()
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [grantNotice, setGrantNotice] = useState("");
  const [grantError, setGrantError] = useState("");

  useEffect(() => {
    function syncAccounts() {
      setCreatedAccounts(readCreatedAccounts());
      setFirstSeen(readAccountFirstSeenMap());
    }

    function handleStorage(event: StorageEvent) {
      if (
        event.key === null ||
        event.key === CREATED_ACCOUNTS_STORAGE_KEY ||
        event.key === ACCOUNT_FIRST_SEEN_STORAGE_KEY
      ) {
        syncAccounts();
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const accounts = useMemo(
    () => getAdminAccounts(grantIds, createdAccounts, firstSeen),
    [createdAccounts, firstSeen, grantIds]
  );
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleAccounts = normalizedQuery
    ? accounts.filter((account) =>
        [account.displayName, account.username, account.email ?? ""].some(
          (value) => value.toLowerCase().includes(normalizedQuery)
        )
      )
    : accounts;

  function handleGrantToggle(account: AdminAccountRecord) {
    const nextGranted = !account.founderGranted;
    const result = setFounderBadgeGrant(account.id, nextGranted, user);
    if (!result.ok) {
      setGrantError(result.error);
      setGrantNotice("");
      return;
    }
    setGrantError("");
    const nameWithEnd = account.displayName.endsWith(".")
      ? account.displayName
      : `${account.displayName}.`;
    setGrantNotice(
      nextGranted
        ? `Gave ${account.displayName} the Founder badge.`
        : `Removed the Founder badge from ${nameWithEnd}`
    );
  }

  function handleModeratorToggle(
    account: AdminAccountRecord,
    makeModerator: boolean
  ) {
    const result = setSiteModeratorRole(account.id, makeModerator, user);
    if (!result.ok) {
      setGrantError(result.error);
      setGrantNotice("");
      return;
    }
    setGrantError("");
    const nameWithEnd = account.displayName.endsWith(".")
      ? account.displayName
      : `${account.displayName}.`;
    setGrantNotice(
      makeModerator
        ? `Made ${account.displayName} a Site Moderator.`
        : `Removed the Site Moderator role from ${nameWithEnd}`
    );
  }

  return (
    <div className="founder-admin-page">
      <Link className="back-link founder-admin-back-link" href="/settings">
        ← Back to account settings
      </Link>

      <section className="panel founder-admin-hero">
        <p className="eyebrow">Admin</p>
        <h1>Site administration</h1>
        <p className="founder-admin-intro">
          Manage Founder badges, Site Moderators, warnings, bans, ban appeals,
          and the ad rotation. This area is only open to Calvin&apos;s primary
          founder account.
        </p>
      </section>

      <section
        className="panel founder-admin-section"
        aria-labelledby="founder-badges-heading"
      >
        <div className="founder-admin-section-head">
          <div>
            <p className="eyebrow">Accounts</p>
            <h2 id="founder-badges-heading">Founder badges</h2>
            <p className="founder-admin-section-copy">
              Give a Founder badge to show the gold Founder seal and profile
              badge. Remove it to return the account to its earlier
              verification. Site Moderators keep their normal profile look.
            </p>
          </div>
        </div>

        <label className="founder-admin-search" htmlFor="founder-admin-account-search">
          <span>Search accounts</span>
          <input
            id="founder-admin-account-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Name, @username, or email"
            autoComplete="off"
          />
        </label>
        <p className="founder-admin-account-count" aria-live="polite">
          {visibleAccounts.length === accounts.length
            ? `${accounts.length} accounts`
            : `${visibleAccounts.length} of ${accounts.length} accounts`}
        </p>

        {visibleAccounts.length > 0 ? (
          <ul className="founder-admin-account-list">
            {visibleAccounts.map((account) => {
              const sealVariant = getAccountSealVariant(account);
              const accountIsModerator = isSiteModerator(account, moderatorIds);
              return (
                <li key={account.id} className="founder-admin-account-row">
                  <ProfileAvatar
                    className="avatar founder-admin-account-avatar"
                    userId={account.id}
                    fallback={account.avatar}
                  />
                  <div className="founder-admin-account-copy">
                    <strong className="founder-admin-account-name">
                      {account.displayName}
                      {sealVariant ? (
                        <VerifiedSeal
                          className="founder-admin-account-seal"
                          variant={sealVariant}
                          userId={account.id}
                        />
                      ) : null}
                    </strong>
                    <span className="founder-admin-account-meta">
                      @{account.username}
                      {account.email ? ` · ${account.email}` : ""}
                    </span>
                    <span className="founder-admin-account-status">
                      {getSourceLabel(account.source)} · {getAccountStatus(account)}
                      {accountIsModerator ? " · Site Moderator" : ""}
                    </span>
                  </div>
                  {account.isPrimaryFounder ? (
                    <span className="pill soft founder-admin-primary-pill">
                      Primary founder
                    </span>
                  ) : (
                    <div className="founder-admin-account-actions">
                      <button
                        type="button"
                        className={`founder-admin-grant-button${account.founderGranted ? " is-remove" : ""}`}
                        onClick={() => handleGrantToggle(account)}
                        aria-label={`${account.founderGranted ? "Remove Founder badge from" : "Give Founder badge to"} ${account.displayName}`}
                      >
                        {account.founderGranted
                          ? "Remove Founder badge"
                          : "Give Founder badge"}
                      </button>
                      <button
                        type="button"
                        className={`founder-admin-grant-button founder-admin-moderator-button${accountIsModerator ? " is-remove" : ""}`}
                        onClick={() =>
                          handleModeratorToggle(account, !accountIsModerator)
                        }
                        aria-label={
                          accountIsModerator
                            ? `Remove Site Moderator role from ${account.displayName}`
                            : `Make ${account.displayName} a Site Moderator`
                        }
                      >
                        {accountIsModerator
                          ? "Remove Site Moderator"
                          : "Make Site Moderator"}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="founder-admin-empty">No accounts match your search.</p>
        )}

        {grantError ? (
          <p className="founder-admin-error" role="alert">
            {grantError}
          </p>
        ) : null}
        {grantNotice ? (
          <p className="founder-admin-saved" role="status">
            {grantNotice}
          </p>
        ) : null}
      </section>

      <ModerationPanel
        actor={user}
        accounts={accounts}
        moderatorIds={moderatorIds}
        warnings={warnings}
        bans={bans}
        headingId="admin-moderation-heading"
      />

      <BanAppealsSection appeals={appeals} accounts={accounts} bans={bans} />

      <AdRotationSection user={user} />
    </div>
  );
}
