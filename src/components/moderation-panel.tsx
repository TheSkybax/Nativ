"use client";

import { useMemo, useState } from "react";
import { ProfileAvatar } from "./profile-avatar";
import { VerifiedSeal } from "./verified-seal";
import type { AuthSession } from "@/lib/auth-session";
import { isFounderAdmin, type AdminAccountRecord } from "@/lib/founder-admin";
import {
  banAccount,
  getBanForAccount,
  getModerationTargetError,
  getWarningsForAccount,
  isSiteModerator,
  MODERATION_REASON_MAX_LENGTH,
  unbanAccount,
  warnAccount,
  type SiteBan,
  type SiteWarning
} from "@/lib/site-moderation";

function getAccountSealVariant(account: AdminAccountRecord) {
  if (account.hasFounderBadge) {
    return "founder" as const;
  }
  if (account.baseVerified) {
    return account.baseVerificationType ?? ("standard" as const);
  }
  return null;
}

function formatModerationTime(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return "";
  }
  return new Date(time).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

/**
 * Shared warn and ban tools. The founder gets this panel in Admin, and Site
 * Moderators get it on the Moderator page.
 */
export function ModerationPanel({
  actor,
  accounts,
  moderatorIds,
  warnings,
  bans,
  headingId = "moderation-heading"
}: {
  actor: AuthSession;
  accounts: readonly AdminAccountRecord[];
  moderatorIds: readonly string[];
  warnings: readonly SiteWarning[];
  bans: readonly SiteBan[];
  headingId?: string;
}) {
  const actorIsFounder = isFounderAdmin(actor);
  const [searchQuery, setSearchQuery] = useState("");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleAccounts = useMemo(() => {
    if (!normalizedQuery) {
      return accounts;
    }
    return accounts.filter((account) =>
      [account.displayName, account.username, account.email ?? ""].some((value) =>
        value.toLowerCase().includes(normalizedQuery)
      )
    );
  }, [accounts, normalizedQuery]);

  function updateReason(accountId: string, value: string) {
    setReasons((current) => ({ ...current, [accountId]: value }));
    setError("");
    setNotice("");
  }

  function handleWarn(account: AdminAccountRecord) {
    const result = warnAccount(account.id, reasons[account.id] ?? "", actor);
    if (!result.ok) {
      setError(result.error);
      setNotice("");
      return;
    }
    setReasons((current) => ({ ...current, [account.id]: "" }));
    setError("");
    setNotice(
      `Gave ${account.displayName} a warning: ${result.value.reason}`
    );
  }

  function handleBan(account: AdminAccountRecord) {
    const result = banAccount(account.id, reasons[account.id] ?? "", actor);
    if (!result.ok) {
      setError(result.error);
      setNotice("");
      return;
    }
    setReasons((current) => ({ ...current, [account.id]: "" }));
    setError("");
    setNotice(`Banned ${account.displayName} from Nativ.`);
  }

  function handleUnban(account: AdminAccountRecord) {
    const result = unbanAccount(account.id, actor);
    if (!result.ok) {
      setError(result.error);
      setNotice("");
      return;
    }
    setError("");
    setNotice(`Removed the ban from ${account.displayName}.`);
  }

  return (
    <section
      className="panel founder-admin-section moderation-panel"
      aria-labelledby={headingId}
    >
      <div className="founder-admin-section-head">
        <div>
          <p className="eyebrow">Moderation</p>
          <h2 id={headingId}>Warnings and bans</h2>
          <p className="founder-admin-section-copy">
            Give a warning to an account or ban it from Nativ. Warnings show a
            banner to that account. Banned accounts cannot sign in, and any
            active session is signed out. A banned sign-in is sent to the ban
            appeal page. Give a reason for each action.
          </p>
        </div>
      </div>

      <label className="founder-admin-search" htmlFor={`${headingId}-account-search`}>
        <span>Search accounts</span>
        <input
          id={`${headingId}-account-search`}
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
        <ul className="moderation-account-list">
          {visibleAccounts.map((account) => {
            const sealVariant = getAccountSealVariant(account);
            const targetIsModerator = isSiteModerator(account, moderatorIds);
            const accountWarnings = getWarningsForAccount(warnings, account.id);
            const accountBan = getBanForAccount(bans, account.id);
            const targetError = getModerationTargetError(
              account.id,
              actor,
              moderatorIds
            );
            const reasonInputId = `${headingId}-reason-${account.id}`;
            const latestWarning = accountWarnings[accountWarnings.length - 1];
            const reasonValue = reasons[account.id] ?? "";
            const hasReason = reasonValue.trim().length > 0;

            return (
              <li
                key={account.id}
                className={`moderation-account-row${accountBan ? " is-banned" : ""}`}
              >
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
                  <div className="moderation-account-flags">
                    {targetIsModerator ? (
                      <span className="pill soft moderation-moderator-pill">
                        Site Moderator
                      </span>
                    ) : null}
                    {account.isPrimaryFounder ? (
                      <span className="pill soft moderation-founder-pill">
                        Primary founder
                      </span>
                    ) : null}
                    {accountWarnings.length > 0 ? (
                      <span className="moderation-warning-count">
                        {accountWarnings.length} {accountWarnings.length === 1 ? "warning" : "warnings"}
                      </span>
                    ) : null}
                    {accountBan ? (
                      <span className="moderation-banned-pill">Banned</span>
                    ) : null}
                  </div>
                  {latestWarning ? (
                    <span className="moderation-warning-note">
                      Latest warning: “{latestWarning.reason}”
                      {latestWarning.issuedByName
                        ? ` — ${latestWarning.issuedByName}`
                        : ""}
                      {formatModerationTime(latestWarning.issuedAt)
                        ? ` · ${formatModerationTime(latestWarning.issuedAt)}`
                        : ""}
                    </span>
                  ) : null}
                  {accountBan ? (
                    <span className="moderation-ban-note">
                      Ban reason: {accountBan.reason}
                      {accountBan.issuedByName ? ` — ${accountBan.issuedByName}` : ""}
                    </span>
                  ) : null}
                </div>

                <div className="moderation-account-actions">
                  {targetError ? (
                    <span className="moderation-locked-note">{targetError}</span>
                  ) : accountBan ? (
                    actorIsFounder ? (
                      <button
                        type="button"
                        className="moderation-action-button is-unban"
                        onClick={() => handleUnban(account)}
                        aria-label={`Unban ${account.displayName}`}
                      >
                        Unban
                      </button>
                    ) : (
                      <span className="moderation-locked-note">
                        This account is banned from Nativ. Only the founder can
                        remove a ban.
                      </span>
                    )
                  ) : (
                    <>
                      <label className="moderation-reason-field" htmlFor={reasonInputId}>
                        <span>Reason</span>
                        <input
                          id={reasonInputId}
                          type="text"
                          maxLength={MODERATION_REASON_MAX_LENGTH}
                          value={reasonValue}
                          onChange={(event) =>
                            updateReason(account.id, event.target.value)
                          }
                          placeholder="Why is this action needed?"
                        />
                      </label>
                      <div className="moderation-action-buttons">
                        <button
                          type="button"
                          className="moderation-action-button is-warn"
                          onClick={() => handleWarn(account)}
                          disabled={!hasReason}
                          title={hasReason ? undefined : "Enter a reason first."}
                          aria-label={`Warn ${account.displayName}`}
                        >
                          Warn
                        </button>
                        <button
                          type="button"
                          className="moderation-action-button is-ban"
                          onClick={() => handleBan(account)}
                          disabled={!hasReason}
                          title={hasReason ? undefined : "Enter a reason first."}
                          aria-label={`Ban ${account.displayName}`}
                        >
                          Ban
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="founder-admin-empty">No accounts match your search.</p>
      )}

      {error ? (
        <p className="founder-admin-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="founder-admin-saved" role="status">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
