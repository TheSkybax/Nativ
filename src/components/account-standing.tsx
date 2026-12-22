import type { SiteWarning } from "@/lib/site-moderation";

const warningDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric"
});

function formatWarningDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : warningDateFormatter.format(date);
}

/** Shows the signed-in account its standing and every warning reason. */
export function AccountStanding({
  warnings
}: {
  warnings: readonly SiteWarning[];
}) {
  const sortedWarnings = [...warnings].sort(
    (first, second) =>
      Date.parse(second.issuedAt) - Date.parse(first.issuedAt)
  );
  const count = sortedWarnings.length;
  const hasWarnings = count > 0;
  const warningLabel = `${count} ${count === 1 ? "warning" : "warnings"}`;

  return (
    <div
      className={`panel account-settings-standing${hasWarnings ? " has-warnings" : ""}`}
      role="region"
      aria-labelledby="account-standing-heading"
    >
      <div className="account-standing-head">
        <div>
          <p className="eyebrow">Account standing</p>
          <h2 id="account-standing-heading">
            {hasWarnings ? `${warningLabel} on your account` : "Good standing"}
          </h2>
          <p className="account-standing-copy">
            {hasWarnings
              ? `Site Moderators gave you ${
                  count === 1 ? "this warning" : "these warnings"
                }. The ${count === 1 ? "reason is" : "reasons are"} listed below.`
              : "You have 0 warnings. Your account is in good standing."}
          </p>
        </div>
        <span className="account-standing-pill">{warningLabel}</span>
      </div>

      {hasWarnings ? (
        <ul className="account-standing-warning-list" aria-label="Warning reasons">
          {sortedWarnings.map((warning) => {
            const issuedDate = formatWarningDate(warning.issuedAt);
            return (
              <li key={warning.id} className="account-standing-warning">
                <span className="account-standing-warning-reason">
                  {warning.reason}
                </span>
                <span className="account-standing-warning-meta">
                  {warning.issuedByName
                    ? `From ${warning.issuedByName}`
                    : "From a Site Moderator"}
                  {issuedDate ? ` · ${issuedDate}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
