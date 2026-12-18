"use client";

import Link from "next/link";
import { formatCommunityKickRemainingTime } from "@/lib/community-admin";
import { getCommunityJoinGate } from "@/lib/community-membership";
import { useCommunityKickCooldown } from "./use-community-kick-cooldown";
import { useAuth } from "./auth-provider";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";

export function CommunityJoinButton({
  community
}: {
  community: {
    id: string;
    slug: string;
    verifiedOnly: boolean;
    visibility: "public" | "private" | "restricted";
    founderId: string;
    moderatorIds: string[];
    invites: Array<{ userId: string }>;
    bannedUserIds: string[];
    kickedUserIds: string[];
    kickedUntilByUserId: Record<string, string>;
  };
}) {
  const { user } = useAuth();
  const { joinedIds, join, leave } = useCommunityMembership();
  const { adjustMemberCount, reinstateMember } = useCommunityStore();
  const actionClass = "primary-action";
  const isStaff = Boolean(
    user &&
    (community.founderId === user.id || community.moderatorIds.includes(user.id))
  );
  const invited = Boolean(
    user && community.invites.some((invite) => invite.userId === user.id)
  );
  const isMember = joinedIds.has(community.id);
  const joined = isMember || isStaff;
  const banned = Boolean(user && community.bannedUserIds.includes(user.id));
  const kickCooldownRemainingMs = useCommunityKickCooldown(community, user?.id ?? null);
  const kicked = kickCooldownRemainingMs > 0;
  const gate = getCommunityJoinGate(
    { ...community, invited, isStaff, joined, banned, kicked },
    user
  );

  if (gate === "sign-in") {
    return (
      <Link className={`${actionClass} community-join-link`} href="/login">
        Sign in to join
      </Link>
    );
  }

  if (gate === "banned") {
    return (
      <div className="community-join-locked">
        <button className={actionClass} type="button" disabled>Banned</button>
        <small>You cannot join or take part in this community.</small>
      </div>
    );
  }

  if (gate === "kicked") {
    return (
      <div className="community-join-locked">
        <button className={actionClass} type="button" disabled>Kicked</button>
        <small>
          You were kicked from this community. You can join again in{" "}
          {formatCommunityKickRemainingTime(kickCooldownRemainingMs)}.
        </small>
      </div>
    );
  }

  if (gate === "verification") {
    return (
      <div className="community-join-locked">
        <button className={actionClass} type="button" disabled>Verification required</button>
        <small>Only verified accounts can take part in this space.</small>
      </div>
    );
  }

  if (gate === "invite") {
    return (
      <div className="community-join-locked">
        <button className={actionClass} type="button" disabled>Invite only</button>
        <small>This private community is invite-only. Ask the admin for an invite.</small>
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

        if (!user) {
          return;
        }
        join(community.id);
        reinstateMember(community.slug, user.id);
        adjustMemberCount(community.slug, 1);
      }}
    >
      {joined ? "Joined" : "Join community"}
    </button>
  );
}
