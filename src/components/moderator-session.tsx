"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useAuth } from "./auth-provider";
import { ModeratorPage } from "./moderator-page";
import { SignInPrompt } from "./sign-in-prompt";
import { useSiteModeration } from "./use-site-moderation";
import { isFounderAdmin } from "@/lib/founder-admin";
import { isSiteModerator } from "@/lib/site-moderation";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * Gates the Moderator area. Assigned Site Moderators and the founder can open
 * the warn and ban tools. Nobody else sees the tools.
 */
export function ModeratorSession() {
  const { user, ready } = useAuth();
  const { moderatorIds } = useSiteModeration();
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );

  if (!hydrated || !ready || !user) {
    return (
      <div className="profile-gate founder-admin-gate">
        <SignInPrompt
          eyebrow="Moderator"
          title="Sign in to open Moderator"
          description="Site Moderators can give warnings and ban accounts from Nativ."
          actionLabel="Sign in"
          nextPath="/moderator"
        />
      </div>
    );
  }

  const allowed =
    isFounderAdmin(user) || isSiteModerator(user, moderatorIds);
  if (!allowed) {
    return (
      <div className="founder-admin-page">
        <Link className="back-link founder-admin-back-link" href="/">
          ← Back to feed
        </Link>
        <section className="panel founder-admin-denied" role="alert">
          <p className="eyebrow">Moderator</p>
          <h1>You do not have access</h1>
          <p className="founder-admin-intro">
            Moderator tools are only open to Site Moderators. You are signed in
            as <strong>{user.displayName}</strong>.
          </p>
          <div className="founder-admin-denied-actions">
            <Link className="primary-action founder-admin-action-link" href="/">
              Go to feed
            </Link>
            <Link className="account-settings-profile-link" href="/profile">
              View profile
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <ModeratorPage user={user} />;
}
