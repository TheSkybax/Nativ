"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import { ProfilePostsViewer } from "@/components/profile-posts-viewer";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { useFounderGrantIds } from "@/components/use-founder-grants";
import { getSessionProfiles } from "@/lib/known-people";
import type { ProfileRecord } from "@/lib/demo-profiles";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * The posts route uses the same known-people catalog as the profile route:
 * seeded profiles, community names, invited people, and the viewer.
 */
export function ProfilePostsSession({ profiles }: { profiles: ProfileRecord[] }) {
  const { user, ready } = useAuth();
  const founderGrantIds = useFounderGrantIds();
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );
  const session = useMemo(
    () => (user ? getSessionProfiles(profiles, user, founderGrantIds) : null),
    [founderGrantIds, profiles, user]
  );

  if (!hydrated || !ready || !user || !session) {
    return (
      <div className="profile-gate">
        <SignInPrompt
          eyebrow="Profile posts"
          title="Sign in to view posts"
          description="Post history is part of the member experience. Sign in to see this account's posts."
        />
      </div>
    );
  }

  return (
    <ProfilePostsViewer
      key={user.id}
      profiles={session.profiles}
      viewer={session.viewerProfile.account}
    />
  );
}
