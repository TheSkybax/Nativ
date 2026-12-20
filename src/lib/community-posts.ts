import type { FeedPost } from "@/components/feed-post-card";
import { isCommunityOwnerBlocked } from "./community-blocks";
import type { PostImage } from "./post-images";
import type { PostPoll } from "./post-poll";
import {
  isCommunityBanned,
  isCommunityKickCooldownActive,
  type ManagedCommunity,
  type CommunityPostingPolicy
} from "./community-admin";
import { demoCommunityPosts } from "./communities";
import type { CommunityVisibility } from "./community-rules";
import { demoPosts, demoUsers } from "./demo-data";
import { demoPeople } from "./demo-people";
import { getPostCommunityId, getPostRoot, type CommunityPostChain } from "./post-community";

export type CommunityPostingGate =
  | "sign-in"
  | "verification"
  | "join"
  | "banned"
  | "kicked"
  | "allowed";

type CommunityAccessShape = Pick<
  ManagedCommunity,
  "id" | "founderId" | "moderatorIds" | "visibility" | "bannedUserIds"
>;

type CommunityPostingShape = CommunityAccessShape &
  Pick<ManagedCommunity, "postingPolicy" | "kickedUserIds"> &
  Partial<Pick<ManagedCommunity, "kickedUntilByUserId">>;

type CommunityPostShape = CommunityPostChain & {
  visibility: string;
  authorId?: string;
};

export function getCommunityPostVisibility(
  visibility: CommunityVisibility
): "everyone" | "verified-only" | "private" {
  if (visibility === "public") {
    return "everyone";
  }

  return visibility === "restricted" ? "verified-only" : "private";
}

export function getCommunityPostingAudienceLabel(visibility: CommunityVisibility) {
  if (visibility === "public") {
    return "Everyone in the community";
  }

  return visibility === "restricted"
    ? "Verified members of the community"
    : "Members of the community";
}

/** The audience is part of the community, so edits cannot move it elsewhere. */
export function getCommunityAudienceNote(visibility: CommunityVisibility) {
  if (visibility === "public") {
    return "Anyone can read this post in the community, and members also see it in Following.";
  }

  return visibility === "restricted"
    ? "Only verified accounts can read this community and see its posts in Following."
    : "Only members can read this post in the community and see it in Following.";
}

export function isCommunityStaff(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds">,
  viewerId: string | null | undefined
) {
  return Boolean(
    viewerId &&
      (community.founderId === viewerId || community.moderatorIds.includes(viewerId))
  );
}

/** Staff are part of their community even when they never pressed Join. */
export function isCommunityMember(
  community: Pick<ManagedCommunity, "id" | "founderId" | "moderatorIds"> &
    Partial<Pick<ManagedCommunity, "bannedUserIds">>,
  viewerId: string | null | undefined,
  joinedIds: ReadonlySet<string>
) {
  if (!viewerId || isCommunityBanned(community, viewerId)) {
    return false;
  }

  return joinedIds.has(community.id) || isCommunityStaff(community, viewerId);
}

/**
 * The single posting gate for a community page. Every community is
 * members-only for posting; verification and bans can lock it further.
 */
export function getCommunityPostingGate(
  community: CommunityPostingShape,
  viewer: { id: string; verified: boolean } | null,
  joinedIds: ReadonlySet<string>
): CommunityPostingGate {
  if (!viewer) {
    return "sign-in";
  }

  if (isCommunityBanned(community, viewer.id)) {
    return "banned";
  }

  if (isCommunityKickCooldownActive(community, viewer.id)) {
    return "kicked";
  }

  const policy: CommunityPostingPolicy = community.postingPolicy;

  if (community.visibility === "restricted" && !viewer.verified) {
    return "verification";
  }

  if (policy === "verified" && !viewer.verified) {
    return "verification";
  }

  if (!isCommunityMember(community, viewer.id, joinedIds)) {
    return "join";
  }

  return "allowed";
}

/** Members who are not banned can like, comment, and vote on community posts. */
export function canInteractWithCommunityPost(
  community: Pick<ManagedCommunity, "id" | "founderId" | "moderatorIds"> &
    Partial<Pick<ManagedCommunity, "bannedUserIds">>,
  viewerId: string | null | undefined,
  joinedIds: ReadonlySet<string>
) {
  return isCommunityMember(community, viewerId, joinedIds);
}

/**
 * Staff can delete member posts. Only the admin can delete posts written by the
 * admin or by a moderator.
 */
export function canDeleteCommunityPost(
  community: Pick<ManagedCommunity, "founderId" | "moderatorIds">,
  actorId: string | null | undefined,
  postAuthorId: string | null | undefined
): boolean {
  if (!actorId || !postAuthorId) {
    return false;
  }

  if (actorId === postAuthorId) {
    return true;
  }

  if (actorId === community.founderId) {
    return true;
  }

  if (!community.moderatorIds.includes(actorId)) {
    return false;
  }

  return (
    postAuthorId !== community.founderId && !community.moderatorIds.includes(postAuthorId)
  );
}

/**
 * One audience rule for community posts everywhere. A private community is
 * members-only; otherwise a post can be narrower than its community, so a
 * verified-only seed stays verified-only inside a public community.
 */
export function getEffectiveCommunityPostVisibility(
  post: CommunityPostShape,
  community: Pick<ManagedCommunity, "visibility">
): string {
  if (community.visibility === "private") {
    return "private";
  }

  const root = getPostRoot(post).visibility;
  if (root === "private") {
    return "private";
  }

  if (root === "verified-only" || root === "verified-followers") {
    return root;
  }

  if (community.visibility === "restricted") {
    return "verified-only";
  }

  if (root === "followers") {
    return "followers";
  }

  return "everyone";
}

/** Card label for a community post's effective audience. */
export function getCommunityPostVisibilityLabel(
  post: CommunityPostShape,
  community: Pick<ManagedCommunity, "visibility">
) {
  const audience = getEffectiveCommunityPostVisibility(post, community);

  if (audience === "private") {
    return community.visibility === "private" ? "Members" : "Only me";
  }

  if (audience === "verified-only") {
    return "Verified only";
  }

  if (audience === "followers") {
    return "Followers only";
  }

  if (audience === "verified-followers") {
    return "Verified AND Following";
  }

  return "Everyone";
}

/**
 * Community posts stay in their community, and in Following only for members.
 * The post's own audience still restricts who can read it inside that space.
 */
export function canViewCommunityPost(
  post: CommunityPostShape,
  viewer: { id: string; verified: boolean } | null,
  communities: readonly CommunityAccessShape[],
  joinedIds: ReadonlySet<string>,
  options: {
    requireMembership?: boolean;
    followed?: ReadonlySet<string>;
    /** Blocks that involve the viewer; an admin block removes access. */
    blocks?: ReadonlySet<string>;
  } = {}
) {
  const communityId = getPostCommunityId(post);
  if (!communityId) {
    return false;
  }

  const community = communities.find((entry) => entry.id === communityId);

  // Banned people cannot see the community or any of its posts.
  if (community && isCommunityBanned(community, viewer?.id)) {
    return false;
  }

  // A block with the admin removes the community and its posts from the
  // viewer's experience, in both directions.
  if (
    community &&
    viewer &&
    options.blocks &&
    isCommunityOwnerBlocked(community, viewer.id, options.blocks)
  ) {
    return false;
  }

  const member = community
    ? isCommunityMember(community, viewer?.id, joinedIds)
    : Boolean(viewer && joinedIds.has(communityId));

  if (options.requireMembership && !member) {
    return false;
  }

  // Private communities rely on their own page and join gate for access.
  if (community?.visibility === "private") {
    return true;
  }

  const root = getPostRoot(post);
  const audience = community
    ? getEffectiveCommunityPostVisibility(root, community)
    : root.visibility;

  if (audience === "everyone") {
    return true;
  }

  if (audience === "verified-only") {
    return viewer?.verified === true;
  }

  if (audience === "private") {
    return Boolean(viewer && root.authorId === viewer.id);
  }

  const isAuthor = Boolean(viewer && root.authorId === viewer.id);
  const followed = options.followed ?? new Set<string>();
  const audienceMatch = isAuthor || Boolean(root.authorId && followed.has(root.authorId));

  if (audience === "followers") {
    return Boolean(viewer && audienceMatch);
  }

  if (audience === "verified-followers") {
    return Boolean(viewer?.verified && audienceMatch);
  }

  return false;
}

/** Following only includes community posts when the viewer is in that community. */
export function canViewCommunityPostInFollowing(
  post: CommunityPostShape,
  viewer: { id: string; verified: boolean } | null,
  communities: readonly CommunityAccessShape[],
  joinedIds: ReadonlySet<string>,
  followed: ReadonlySet<string> = new Set(),
  blocks: ReadonlySet<string> = new Set()
) {
  return canViewCommunityPost(post, viewer, communities, joinedIds, {
    requireMembership: true,
    followed,
    blocks
  });
}

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "NA"
  );
}

/** Turns a seeded community post into the shared feed card shape. */
export function toCommunityFeedPost(
  post: (typeof demoCommunityPosts)[number],
  community: Pick<ManagedCommunity, "id" | "visibility">
): FeedPost {
  const person = demoPeople.find((entry) => entry.userId === post.authorId);

  return {
    id: post.id,
    authorId: post.authorId,
    text: `${post.title}\n\n${post.body}`,
    createdAt: post.createdAt,
    visibility: getCommunityPostVisibility(community.visibility),
    contentType: "text",
    communityId: community.id,
    author: {
      displayName: person?.displayName ?? post.author,
      username: person?.username,
      avatar: person?.avatar ?? getInitials(post.author),
      verified: person?.verified ?? false,
      verificationType: person?.verified ? person?.verificationType : undefined
    }
  };
}

/**
 * Every seeded post that belongs to a community: the community fixtures plus
 * regular demo posts tagged with a community, such as post-3 in Makers Lab.
 */
export function getSeededCommunityFeedPosts(
  communities: readonly Pick<ManagedCommunity, "id" | "visibility">[]
) {
  const fixturePosts = demoCommunityPosts.flatMap((post) => {
    const community = communities.find((entry) => entry.id === post.communityId);
    return community ? [toCommunityFeedPost(post, community)] : [];
  });
  const taggedDemoPosts: FeedPost[] = demoPosts.flatMap((post) => {
    if (!("communityId" in post) || !post.communityId) {
      return [];
    }

    const community = communities.find((entry) => entry.id === post.communityId);
    if (!community) {
      return [];
    }

    return [{
      id: post.id,
      authorId: post.authorId,
      text: post.text ?? "",
      createdAt: post.createdAt,
      visibility: post.visibility,
      contentType: "text",
      tags: "tags" in post ? post.tags : undefined,
      communityId: community.id,
      author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
    }];
  });

  return [...fixturePosts, ...taggedDemoPosts];
}

/** Builds a new community post with the community's audience already applied. */
export function createCommunityPost({
  id,
  text,
  createdAt,
  authorId,
  author,
  community,
  tags,
  poll,
  images
}: {
  id: string;
  text: string;
  createdAt: string;
  authorId: string;
  author: FeedPost["author"];
  community: Pick<ManagedCommunity, "id" | "visibility">;
  tags?: readonly string[];
  poll?: PostPoll | null;
  images?: PostImage[];
}): FeedPost {
  const postPoll = poll ?? undefined;
  const postImages = images?.length ? images : undefined;

  return {
    id,
    authorId,
    text,
    createdAt,
    visibility: getCommunityPostVisibility(community.visibility),
    contentType: postPoll ? "poll" : postImages ? "photo" : "text",
    poll: postPoll,
    images: postImages,
    tags: tags?.length ? [...tags] : undefined,
    communityId: community.id,
    author
  };
}
