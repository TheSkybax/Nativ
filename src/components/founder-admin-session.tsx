"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useAuth } from "./auth-provider";
import { FounderAdminPage } from "./founder-admin-page";
import { SignInPrompt } from "./sign-in-prompt";
import { isFounderAdmin } from "@/lib/founder-admin";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * Gates the admin area. The static export prerenders the signed-out prompt,
 * then only Calvin's primary founder account can open the tools.
 */
export function FounderAdminSession() {
  const { user, ready } = useAuth();
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );

  if (!hydrated || !ready || !user) {
    return (
      <div className="profile-gate founder-admin-gate">
        <SignInPrompt
          eyebrow="Admin"
          title="Sign in to open Admin"
          description="Only the founder account can open site administration."
          actionLabel="Sign in as founder"
          nextPath="/admin"
        />
      </div>
    );
  }

  if (!isFounderAdmin(user)) {
    return (
      <div className="founder-admin-page">
        <Link className="back-link founder-admin-back-link" href="/">
          ← Back to feed
        </Link>
        <section className="panel founder-admin-denied" role="alert">
          <p className="eyebrow">Admin</p>
          <h1>You do not have access</h1>
          <p className="founder-admin-intro">
            Site administration is only open to the founder account. You are
            signed in as <strong>{user.displayName}</strong>.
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

  return <FounderAdminPage user={user} />;
}
