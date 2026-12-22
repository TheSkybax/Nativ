"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ModerationPanel } from "./moderation-panel";
import { useSiteAccounts } from "./use-site-accounts";
import { useSiteModeration } from "./use-site-moderation";
import type { AuthSession } from "@/lib/auth-session";
import { getAdminAccounts } from "@/lib/founder-admin";

export function ModeratorPage({ user }: { user: AuthSession }) {
  const { moderatorIds, warnings, bans } = useSiteModeration();
  const { createdAccounts, firstSeen } = useSiteAccounts();
  const accounts = useMemo(
    () => getAdminAccounts([], createdAccounts, firstSeen),
    [createdAccounts, firstSeen]
  );

  return (
    <div className="founder-admin-page moderator-page">
      <Link className="back-link founder-admin-back-link" href="/">
        ← Back to feed
      </Link>

      <section className="panel founder-admin-hero">
        <p className="eyebrow">Moderator</p>
        <h1>Moderation</h1>
        <p className="founder-admin-intro">
          Give warnings to accounts and ban them from Nativ. Site Moderator
          access does not change how your profile looks.
        </p>
      </section>

      <ModerationPanel
        actor={user}
        accounts={accounts}
        moderatorIds={moderatorIds}
        warnings={warnings}
        bans={bans}
        headingId="moderator-tools-heading"
      />
    </div>
  );
}
