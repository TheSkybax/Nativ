"use client";

import { useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import { ProfilePostsViewer } from "@/components/profile-posts-viewer";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { createDerivedProfile, type ProfileRecord } from "@/lib/demo-profiles";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * The posts route is prerendered with the demo fixtures. The session adds the
 * viewer's derived profile when the viewer is not one of the seeded accounts.
 */
export function ProfilePostsSession({ profiles }: { profiles: ProfileRecord[] }) {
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
          eyebrow="Profile posts"
          title="Sign in to view posts"
          description="Post history is part of the member experience. Sign in to see this account's posts."
        />
      </div>
    );
  }

  const demoViewer = profiles.find((profile) => profile.account.id === user.id);
  const viewerProfile = demoViewer ?? createDerivedProfile(user);
  const viewerProfiles = demoViewer ? profiles : [...profiles, viewerProfile];

  return (
    <ProfilePostsViewer
      key={user.id}
      profiles={viewerProfiles}
      viewer={viewerProfile.account}
    />
  );
}
