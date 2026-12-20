import type { ManagedCommunity } from "./community-admin";
import {
  getPostParticipantIds,
  isBlockedPair,
  isPostFromBlockedUser,
  type BlockablePost
} from "./social-rules";

type CommunityStaff = {
  founderId: string;
  moderatorIds: readonly string[];
};

/**
 * A block between the viewer and the community admin removes the viewer's
 * access to the whole community. The pair key works in both directions.
 */
export function isCommunityOwnerBlocked(
  community: Pick<ManagedCommunity, "founderId">,
  viewerId: string | null | undefined,
  blocks: ReadonlySet<string>
): boolean {
  return Boolean(
    viewerId && community.founderId && isBlockedPair(viewerId, community.founderId, blocks)
  );
}

/**
 * Decides whether a community post stays visible inside its community page
 * when a block exists:
 * - A viewer blocked with a moderator can still see that moderator's posts.
 * - A moderator can still see the posts of blocked members for moderation.
 * - The admin can still see the posts of anyone they blocked, for posterity.
 * - The admin's blocks remove the other person's community access first.
 * - A block with a regular member still hides their posts in the community.
 * Comments keep the normal block filter; this exception covers posts only.
 * Outside the community page, callers keep using isPostFromBlockedUser.
 */
export function canViewCommunityPostAuthor(
  community: CommunityStaff,
  post: BlockablePost,
  viewerId: string | null | undefined,
  blocks: ReadonlySet<string>
): boolean {
  if (!viewerId) {
    return true;
  }

  if (isCommunityOwnerBlocked(community, viewerId, blocks)) {
    return false;
  }

  if (!isPostFromBlockedUser(post, viewerId, blocks)) {
    return true;
  }

  if (community.founderId === viewerId) {
    return true;
  }

  if (community.moderatorIds.includes(viewerId)) {
    return true;
  }

  const blockedParticipants = new Set(
    getPostParticipantIds(post).filter((userId) => isBlockedPair(viewerId, userId, blocks))
  );

  for (const userId of blockedParticipants) {
    if (!community.moderatorIds.includes(userId)) {
      return false;
    }
  }

  return true;
}
