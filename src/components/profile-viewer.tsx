"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ProfileSpace } from "@/components/profile-space";
import { useProfileMusicTrack } from "@/components/profile-music-provider";
import {
  resolveProfileQuery,
  type ProfileAccount,
  type ProfileRecord
} from "@/lib/demo-profiles";

/**
 * Reads the `?user=` deep link on the client so the profile page can be
 * statically exported. The `useSearchParams()` call must live behind a
 * Suspense boundary (see profile/page.tsx) or the static build fails.
 */
export function ProfileViewer({
  profiles,
  viewer,
  developerCosmeticsPreview
}: {
  profiles: ProfileRecord[];
  viewer: ProfileAccount;
  developerCosmeticsPreview: boolean;
}) {
  const searchParams = useSearchParams();
  const requestedQuery = searchParams.get("user");
  const requested = resolveProfileQuery(profiles, requestedQuery);
  // A missing profile cannot take over the player, so any music stops.
  useProfileMusicTrack(requestedQuery?.trim() && !requested ? "stop" : undefined);

  if (requestedQuery?.trim() && !requested) {
    return (
      <section className="empty-state profile-missing" role="alert">
        <p className="eyebrow">Profiles</p>
        <h1>Profile not found</h1>
        <p className="muted">
          That profile link doesn&apos;t match a demo account. Check the address
          or head back to your own profile.
        </p>
        <Link className="primary-action" href="/profile">Go to my profile</Link>
      </section>
    );
  }

  return (
    <ProfileSpace
      profiles={profiles}
      viewer={viewer}
      developerCosmeticsPreview={developerCosmeticsPreview}
      initialViewedAccountId={requested?.account.id ?? viewer.id}
    />
  );
}
