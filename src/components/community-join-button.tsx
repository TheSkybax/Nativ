"use client";

import Link from "next/link";
import { getCommunityJoinGate } from "@/lib/community-membership";
import { useAuth } from "./auth-provider";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";

export function CommunityJoinButton({
  community,
  variant = "primary"
}: {
  community: {
    id: string;
    slug: string;
    verifiedOnly: boolean;
    visibility: "public" | "private" | "restricted";
    founderId: string;
    moderatorIds: string[];
    invites: Array<{ userId: string }>;
  };
  variant?: "primary" | "directory";
}) {
  const { user } = useAuth();
  const { joinedIds, join, leave } = useCommunityMembership();
  const { adjustMemberCount } = useCommunityStore();
  const actionClass = variant === "directory"
    ? "join-community-button community-join-button"
    : "primary-action";
  const isStaff = Boolean(
    user &&
    (community.founderId === user.id || community.moderatorIds.includes(user.id))
  );
  const invited = Boolean(
    user && community.invites.some((invite) => invite.userId === user.id)
  );
  const isMember = joinedIds.has(community.id);
  const joined = isMember || isStaff;
  const gate = getCommunityJoinGate(
    { ...community, invited, isStaff, joined },
    user
  );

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

  if (gate === "invite") {
    return (
      <div className={`community-join-locked${variant === "directory" ? " is-directory" : ""}`}>
        <button className={actionClass} type="button" disabled>Invite only</button>
        <small>
          {variant === "directory"
            ? "Ask the admin for an invite"
            : "This private community is invite-only. Ask the admin for an invite."}
        </small>
      </div>
    );
  }

  if (isStaff && community.visibility === "private") {
    return (
      <button className={actionClass} type="button" disabled>
        Joined
      </button>
    );
  }

  return (
    <button
      className={actionClass}
      type="button"
      aria-pressed={joined}
      onClick={() => {
        if (joined) {
          leave(community.id);
          if (isMember) {
            adjustMemberCount(community.slug, -1);
          }
          return;
        }

        join(community.id);
        adjustMemberCount(community.slug, 1);
      }}
    >
      {joined ? "Joined" : "Join community"}
    </button>
  );
}
