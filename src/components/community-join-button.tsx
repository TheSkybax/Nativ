"use client";

import Link from "next/link";
import { getCommunityJoinGate } from "@/lib/community-membership";
import { useAuth } from "./auth-provider";
import { useCommunityMembership } from "./community-membership-provider";

export function CommunityJoinButton({
  community,
  variant = "primary"
}: {
  community: {
    id: string;
    verifiedOnly: boolean;
    visibility: "public" | "private" | "restricted";
  };
  variant?: "primary" | "directory";
}) {
  const { user } = useAuth();
  const { joinedIds, join, leave } = useCommunityMembership();
  const actionClass = variant === "directory"
    ? "join-community-button community-join-button"
    : "primary-action";

  const gate = getCommunityJoinGate(community, user);

  if (gate === "sign-in") {
    return (
      <Link className={`${actionClass} community-join-link`} href="/login">
        Sign in to join
      </Link>
    );
  }

  if (gate === "verification") {
    return (
      <div className={`community-join-locked${variant === "directory" ? " is-directory" : ""}`}>
        <button className={actionClass} type="button" disabled>Verification required</button>
        <small>
          {variant === "directory"
            ? "Verified accounts only"
            : "Only verified accounts can take part in this space."}
        </small>
      </div>
    );
  }

  const joined = joinedIds.has(community.id);

  return (
    <button
      className={actionClass}
      type="button"
      aria-pressed={joined}
      onClick={() => (joined ? leave(community.id) : join(community.id))}
    >
      {joined ? "Joined" : "Join community"}
    </button>
  );
}
