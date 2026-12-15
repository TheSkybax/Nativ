export type DiscoveryViewer = {
  id: string;
  verified: boolean;
};

export type DiscoveryPost = {
  id: string;
  authorId: string;
  visibility: string;
  createdAt: string;
  isAd?: boolean;
  text?: string;
  tags?: ReadonlyArray<string>;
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
  blocks?: Set<string>;
  limit?: number;
  engagement?: Readonly<Record<string, PostEngagement>>;
  /** Viewer-owned reposts allowed into the trending list. */
  allowedOwnPostIds?: ReadonlySet<string>;
};

function isBlockedPair(viewerId: string, targetId: string, blocks: Set<string>) {
  if (viewerId === targetId) {
    return false;
  }

  return blocks.has([viewerId, targetId].sort().join(":"));
}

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
        return false;
      }

      if (post.authorId === viewer.id && !options.allowedOwnPostIds?.has(post.id)) {
        return false;
      }

      if (isBlockedPair(viewer.id, post.authorId, blocks)) {
        return false;
      }

      if (post.visibility === "private") {
        return false;
      }

      if (post.visibility === "followers" && !followed.has(post.authorId)) {
        return false;
      }

      if (post.visibility === "verified-only" && !viewer.verified) {
        return false;
      }

      return true;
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
