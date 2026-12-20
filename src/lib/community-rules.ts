import { canViewCommunityPostAuthor } from "./community-blocks";
import { normalizeBlockKey } from "./social-rules";

export type CommunityVisibility = "public" | "private" | "restricted";
export type CommunityMemberRole = "member" | "moderator" | "admin";

export type CommunityDefinition = {
  id: string;
  slug: string;
  name: string;
  visibility: CommunityVisibility;
  requiresVerification?: boolean;
  membersOnlyPosting?: boolean;
  verifiedOnlyParticipation?: boolean;
  founderId?: string;
  moderatorIds?: readonly string[];
  moderators?: Set<string>;
  bannedUsers?: Set<string>;
  blockedUsers?: Set<string>;
};

export type CommunityPost = {
  id: string;
  authorId: string;
  communityId: string;
  createdAt: string;
};

// `memberships` maps a user id to that user's role, so a role is only ever
// returned for the user it belongs to. Never fall back to another member's
// role: that would hand a moderator's permissions to everyone else.
function resolveMembershipRole(
  userId: string,
  memberships: Record<string, CommunityMemberRole>
): CommunityMemberRole | null {
  return Object.hasOwn(memberships, userId) ? memberships[userId] : null;
}

export function getCommunityRole(
  userId: string,
  memberships: Record<string, CommunityMemberRole>
) {
  return resolveMembershipRole(userId, memberships) ?? "member";
}

export function canModerateCommunity(
  userId: string,
  memberships: Record<string, CommunityMemberRole>
) {
  const role = resolveMembershipRole(userId, memberships);
  return role === "moderator" || role === "admin";
}

export function canJoinCommunity(
  user: { id: string; verified: boolean },
  community: CommunityDefinition,
  memberships: Record<string, CommunityMemberRole>
) {
  if (community.bannedUsers?.has(user.id)) {
    return false;
  }

  if (community.requiresVerification && !user.verified) {
    return false;
  }

  if (community.verifiedOnlyParticipation && !user.verified) {
    return false;
  }

  const role = resolveMembershipRole(user.id, memberships);
  if (role === "admin" || role === "moderator") {
    return true;
  }

  return community.visibility !== "restricted" || user.verified || !!role;
}

export function canPostToCommunity(
  user: { id: string; verified: boolean },
  community: CommunityDefinition,
  memberships: Record<string, CommunityMemberRole>
) {
  if (community.bannedUsers?.has(user.id)) {
    return false;
  }

  if (community.verifiedOnlyParticipation && !user.verified) {
    return false;
  }

  const role = resolveMembershipRole(user.id, memberships);
  if (role === "moderator" || role === "admin") {
    return true;
  }

  if (community.membersOnlyPosting) {
    return !!role;
  }

  return true;
}

export function filterCommunityPosts(
  posts: CommunityPost[],
  options: {
    viewerId: string;
    community: Pick<CommunityDefinition, "id" | "visibility" | "bannedUsers" | "blockedUsers"> &
      Partial<Pick<CommunityDefinition, "founderId" | "moderatorIds">>;
  }
) {
  // Older callers stored pair keys in either order; normalize them for the shared rule.
  const blocks = new Set<string>();
  for (const key of options.community.blockedUsers ?? []) {
    const [first, second, ...rest] = key.split(":");
    blocks.add(!first || !second || rest.length ? key : normalizeBlockKey(first, second));
  }
  const staff = {
    founderId: options.community.founderId ?? "",
    moderatorIds: options.community.moderatorIds ?? []
  };

  return posts.filter((post) => {
    if (post.communityId !== options.community.id) {
      return false;
    }

    if (options.community.bannedUsers?.has(post.authorId)) {
      return false;
    }

    return canViewCommunityPostAuthor(staff, post, options.viewerId, blocks);
  });
}
