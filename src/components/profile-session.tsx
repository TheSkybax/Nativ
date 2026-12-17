"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import { useCommunityStore } from "@/components/community-store-provider";
import { ProfileViewer } from "@/components/profile-viewer";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { getSessionProfiles } from "@/lib/known-people";
import type { ProfileRecord } from "@/lib/demo-profiles";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * The profile route is prerendered with the demo profile fixtures. The session
 * adds community names, invited people, and the viewer's own derived profile.
 */
export function ProfileSession({
  profiles,
  developerCosmeticsPreview
}: {
  profiles: ProfileRecord[];
  developerCosmeticsPreview: boolean;
}) {
  const { user, ready } = useAuth();
  const { communities } = useCommunityStore();
  // The static export always prerenders the signed-out gate. Hold that gate
  // through hydration so a stored session cannot swap the tree mid-hydration.
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );
  const session = useMemo(
    () => (user ? getSessionProfiles(profiles, communities, user) : null),
    [communities, profiles, user]
  );

  if (!hydrated || !ready || !user || !session) {
    return (
      <div className="profile-gate">
        <SignInPrompt
          eyebrow="Profiles"
          title="Sign in to view profiles"
          description="Profiles are part of the member experience. Sign in to see someone's posts, badges, and customization."
        />
      </div>
    );
  }

  return (
    <ProfileViewer
      key={user.id}
      profiles={session.profiles}
      viewer={session.viewerProfile.account}
      developerCosmeticsPreview={developerCosmeticsPreview}
    />
  );
}
