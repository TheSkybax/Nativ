export type DiscoveryViewer = {
  id: string;
  verified: boolean;
};

import { canViewPostForViewer, isPostFromBlockedUser } from "./social-rules";
import { getPostCommunityId } from "./post-community";

export type DiscoveryPost = {
  id: string;
  authorId: string;
  visibility: string;
  createdAt: string;
  isAd?: boolean;
  text?: string;
  contentType?: "text" | "photo" | "video" | "poll";
  tags?: ReadonlyArray<string>;
  communityId?: string;
  repostedBy?: {
    id: string;
    displayName: string;
    avatar: string;
    verified?: boolean;
    verificationType?: "founder" | "standard" | "creator";
  };
  originalPost?: DiscoveryPost;
  author?: {
    displayName?: string;
    username?: string;
    verified?: boolean;
    verificationType?: "founder" | "standard" | "creator";
    avatar?: string;
  };
};

export type PostEngagement = {
  likes: number;
  comments: number;
};

export type RankedDiscoveryPost = DiscoveryPost & {
  discoveryScore: number;
  likeCount: number;
  commentCount: number;
};

export type DiscoveryOptions = {
  followed?: ReadonlySet<string>;
  blocks?: ReadonlySet<string>;
  limit?: number;
  engagement?: Readonly<Record<string, PostEngagement>>;
  /** Viewer-owned reposts allowed into the trending list. */
  allowedOwnPostIds?: ReadonlySet<string>;
  /** When true, sponsored posts are eligible for the feed. */
  includeSponsored?: boolean;
};

function validCount(value: number | undefined) {
  return value !== undefined && Number.isFinite(value) && value > 0
    ? Math.trunc(value)
    : 0;
}

/**
 * Discovery is a trending feed: eligible posts rank by total likes plus
 * comments, and posts with the same total rank newest first.
 */
export function buildDiscoveryFeed(
  posts: ReadonlyArray<DiscoveryPost>,
  viewer: DiscoveryViewer,
  options: DiscoveryOptions = {}
): RankedDiscoveryPost[] {
  const followed = options.followed ?? new Set<string>();
  const blocks = options.blocks ?? new Set<string>();
  const limit = options.limit ?? 6;

  return posts
    .filter((post) => {
      if (post.isAd) {
        return Boolean(options.includeSponsored);
      }

      // Community posts belong to their space and the Following feed only.
      if (getPostCommunityId(post)) {
        return false;
      }

      if (post.authorId === viewer.id && !options.allowedOwnPostIds?.has(post.id)) {
        return false;
      }

      if (isPostFromBlockedUser(post, viewer.id, blocks)) {
        return false;
      }

      // A repost uses the original poster's audience, never the reposter's.
      let root = post;
      while (root.originalPost) {
        root = root.originalPost;
      }

      if (root.visibility === "private") {
        return false;
      }

      return canViewPostForViewer(root, viewer, followed);
    })
    .map((post) => {
      const engagement = options.engagement?.[post.id];
      const likeCount = validCount(engagement?.likes);
      const commentCount = validCount(engagement?.comments);
      const discoveryScore = likeCount + commentCount;

      return {
        ...post,
        discoveryScore,
        likeCount,
        commentCount
      };
    })
    .sort((left, right) => {
      if (right.discoveryScore !== left.discoveryScore) {
        return right.discoveryScore - left.discoveryScore;
      }

      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    })
    .slice(0, limit);
}
