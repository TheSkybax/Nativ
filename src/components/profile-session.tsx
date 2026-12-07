"use client";

import { useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import { ProfileViewer } from "@/components/profile-viewer";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { createDerivedProfile, type ProfileRecord } from "@/lib/demo-profiles";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

/**
 * The profile route is prerendered with the demo profile fixtures. The session
 * decides which profile is the viewer's own; every seeded demo account stays
 * viewable, and an email-only account gets a fresh profile of its own.
 */
export function ProfileSession({
  profiles,
  developerCosmeticsPreview
}: {
  profiles: ProfileRecord[];
  developerCosmeticsPreview: boolean;
}) {
  const { user, ready } = useAuth();
  // The static export always prerenders the signed-out gate. Hold that gate
  // through hydration so a stored session cannot swap the tree mid-hydration.
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );

  if (!hydrated || !ready || !user) {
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

  const demoViewer = profiles.find((profile) => profile.account.id === user.id);
  const viewerProfile = demoViewer ?? createDerivedProfile(user);
  // Demo profiles come first so a demo username can never be shadowed by a
  // derived account with the same username; the viewer's own profile is still
  // reachable through its unique id and its account is passed separately.
  const viewerProfiles = demoViewer ? profiles : [...profiles, viewerProfile];

  return (
    <ProfileViewer
      key={user.id}
      profiles={viewerProfiles}
      viewer={viewerProfile.account}
      developerCosmeticsPreview={developerCosmeticsPreview}
    />
  );
}
