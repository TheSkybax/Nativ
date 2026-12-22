"use client";

import type { SiteWarning } from "@/lib/site-moderation";

/** Shows the signed-in account any warnings it received from Site Moderators. */
export function SiteWarningBanner({
  warnings
}: {
  warnings: readonly SiteWarning[];
}) {
  if (warnings.length === 0) {
    return null;
  }

  const latest = warnings.reduce((current, warning) =>
    Date.parse(warning.issuedAt) > Date.parse(current.issuedAt) ? warning : current
  );

  return (
    <div className="site-warning-banner" role="status" aria-live="polite">
      <div className="site-warning-banner-inner">
        <strong>
          {warnings.length === 1
            ? "You have a warning from the Site Moderators."
            : `You have ${warnings.length} warnings from the Site Moderators.`}
        </strong>
        <p>
          {warnings.length === 1 ? latest.reason : `Latest warning: ${latest.reason}`}
          {latest.issuedByName ? ` — ${latest.issuedByName}` : ""}
        </p>
      </div>
    </div>
  );
}
