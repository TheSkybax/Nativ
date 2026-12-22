"use client";

import type { SiteBanAppeal } from "@/lib/ban-appeals";
import type { AdminAccountRecord } from "@/lib/founder-admin";
import type { SiteBan } from "../lib/site-moderation";

const appealTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

function formatAppealTime(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return "";
  }
  return appealTimeFormatter.format(new Date(time));
}

/** Founder-only list of appeals that banned accounts sent from /ban-appeal. */
export function BanAppealsSection({
  appeals,
  accounts,
  bans
}: {
  appeals: readonly SiteBanAppeal[];
  accounts: readonly AdminAccountRecord[];
  bans: readonly SiteBan[];
}) {
  const accountById = new Map(
    accounts.map((account) => [account.id, account])
  );
  const sortedAppeals = [...appeals].sort(
    (first, second) =>
      Date.parse(second.createdAt) - Date.parse(first.createdAt)
  );
  const appealCountLabel = `${sortedAppeals.length} ${
    sortedAppeals.length === 1 ? "appeal" : "appeals"
  }`;

  return (
    <section
      className="panel founder-admin-section ban-appeals-section"
      aria-labelledby="ban-appeals-heading"
    >
      <div className="founder-admin-section-head">
        <div>
          <p className="eyebrow">Moderation</p>
          <h2 id="ban-appeals-heading">Ban appeals</h2>
          <p className="founder-admin-section-copy">
            Read appeals from banned accounts. To remove a ban, use the
            Warnings and bans section above.
          </p>
        </div>
        <span className="ban-appeals-count">{appealCountLabel}</span>
      </div>

      {sortedAppeals.length > 0 ? (
        <ul className="ban-appeals-list" aria-label="Ban appeals">
          {sortedAppeals.map((appeal) => {
            const account = accountById.get(appeal.targetId);
            const ban = bans.find((item) => item.id === appeal.banId) ?? null;
            const submittedAt = formatAppealTime(appeal.createdAt);
            return (
              <li key={appeal.id} className="ban-appeal-row">
                <div className="ban-appeal-row-head">
                  <div className="ban-appeal-row-account">
                    <strong className="ban-appeal-row-name">
                      {account?.displayName ?? appeal.email}
                    </strong>
                    <span className="ban-appeal-row-meta">
                      {account
                        ? `@${account.username} · ${appeal.email}`
                        : appeal.email}
                    </span>
                  </div>
                  <span
                    className={`ban-appeal-status${
                      ban ? " is-banned" : " is-removed"
                    }`}
                  >
                    {ban ? "Banned" : "Ban removed"}
                  </span>
                </div>
                <p className="ban-appeal-row-message">{appeal.message}</p>
                <p className="ban-appeal-row-ban">
                  {ban
                    ? `Ban reason: ${ban.reason || "No reason was given."}${
                        ban.issuedByName ? ` — ${ban.issuedByName}` : ""
                      }`
                    : "This ban has been removed."}
                </p>
                <p className="ban-appeal-row-time">
                  {submittedAt
                    ? `Submitted ${submittedAt}`
                    : "Submitted appeal"}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="founder-admin-empty">
          No ban appeals yet. Appeals from banned accounts appear here.
        </p>
      )}
    </section>
  );
}
