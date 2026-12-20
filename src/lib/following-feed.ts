import type { FeedPost } from "@/components/feed-post-card";
import { canViewCommunityPost } from "./community-posts";
import type { ManagedCommunity } from "./community-admin";
import { getPostCommunityId } from "./post-community";
import { hasDeletedPostInChain } from "./post-reposts";
import {
  canViewPostForViewer,
  isInViewerFollowingFeed,
  isPostFromBlockedUser
} from "./social-rules";

type FollowingCommunity = Pick<
  ManagedCommunity,
  "id" | "founderId" | "moderatorIds" | "visibility" | "bannedUserIds"
>;

export type FollowingFeedOptions = {
  viewer: { id: string; verified: boolean } | null;
  followed: ReadonlySet<string>;
  /** Pair keys for blocks that involve the viewer. */
  blocks?: ReadonlySet<string>;
  communities: readonly FollowingCommunity[];
  joinedIds: ReadonlySet<string>;
  seededCommunityPosts?: readonly FeedPost[];
  resolvePost: (post: FeedPost) => FeedPost;
  isDeleted: (id: string) => boolean;
};

/**
 * Builds the Following feed in one place. The viewer's own posts, posts from
 * people they follow, and community posts from communities they belong to are
 * eligible; audience rules then decide what is visible.
 */
export function getFollowingFeedPosts(
  posts: readonly FeedPost[],
  options: FollowingFeedOptions
): FeedPost[] {
  const candidates = new Map<string, FeedPost>();
  for (const post of [...posts, ...(options.seededCommunityPosts ?? [])]) {
    if (!candidates.has(post.id)) {
      candidates.set(post.id, post);
    }
  }

  return [...candidates.values()]
    .map((post) => options.resolvePost(post))
    .filter((post) => !hasDeletedPostInChain(post, options.isDeleted))
    .filter((post) => !post.isAd)
    .filter(
      (post) =>
        !isPostFromBlockedUser(
          post,
          options.viewer?.id,
          options.blocks ?? new Set<string>()
        )
    )
    .filter((post) => {
      if (getPostCommunityId(post)) {
        return canViewCommunityPost(post, options.viewer, options.communities, options.joinedIds, {
          requireMembership: true,
          followed: options.followed,
          blocks: options.blocks
        });
      }

      return (
        isInViewerFollowingFeed(post, options.viewer?.id, options.followed) &&
        canViewPostForViewer(post, options.viewer, options.followed)
      );
    })
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
    );
}

