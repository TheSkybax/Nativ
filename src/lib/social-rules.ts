export type VisibilityLevel =
  | "everyone"
  | "verified-only"
  | "followers"
  | "verified-followers"
  | "private";

export type InteractionSetting =
  | "everyone"
  | "verified-only"
  | "followers"
  | "verified-followers"
  | "disabled";

export type Viewer = {
  id: string;
  verified: boolean;
};

export type VisibilityChain = {
  visibility: string;
  originalPost?: VisibilityChain;
};

/**
 * A repost carries its own visibility, but the original post's visibility is
 * still authoritative. Walk the chain so a verified-only original cannot be
 * exposed through an everyones repost.
 */
export function isHiddenFromUnverifiedViewer(
  post: VisibilityChain,
  viewerVerified: boolean
) {
  if (viewerVerified) {
    return false;
  }

  let current: VisibilityChain | undefined = post;
  while (current) {
    if (
      current.visibility === "verified-only" ||
      current.visibility === "verified-followers"
    ) {
      return true;
    }
    current = current.originalPost;
  }

  return false;
}

export type FollowingVisibilityPost = {
  visibility: string;
  authorId?: string;
  originalPost?: FollowingVisibilityPost;
};

/**
 * The Following feed contains the viewer's own posts and posts from the people
 * they follow, and nobody else.
 */
export function isInViewerFollowingFeed(
  post: { authorId?: string },
  viewerId: string | null | undefined,
  followed: ReadonlySet<string>
) {
  if (!viewerId || !post.authorId) {
    return false;
  }

  return post.authorId === viewerId || followed.has(post.authorId);
}

/**
 * The single visibility check for a feed whose follow graph belongs to the
 * current viewer. A repost's original remains authoritative.
 */
export function canViewPostForViewer(
  post: FollowingVisibilityPost,
  viewer: Viewer | null,
  followed: ReadonlySet<string>
) {
  if (post.originalPost) {
    // A repost uses the original poster's audience only, never the reposter's.
    return canViewPostForViewer(post.originalPost, viewer, followed);
  }

  const isAuthor = viewer !== null && post.authorId === viewer.id;

  switch (post.visibility) {
    case "everyone":
      return true;
    case "verified-only":
      return viewer?.verified === true;
    case "followers":
      return isAuthor || (viewer !== null && !!post.authorId && followed.has(post.authorId));
    case "verified-followers":
      return viewer?.verified === true &&
        (isAuthor || (!!post.authorId && followed.has(post.authorId)));
    case "private":
      return isAuthor;
    default:
      return true;
  }
}

export type PostLike = {
  id: string;
  authorId: string;
  visibility: VisibilityLevel;
  createdAt: string;
  isAd?: boolean;
  text?: string;
  repostedBy?: { id: string };
  originalPost?: PostLike;
};

export type BlockablePost = {
  authorId?: string;
  repostedBy?: { id: string };
  originalPost?: BlockablePost;
};

export function normalizeBlockKey(a: string, b: string) {
  return [a, b].sort().join(":");
}

export function isBlockedPair(
  viewerId: string,
  targetId: string,
  blocks: ReadonlySet<string>
) {
  if (viewerId === targetId) {
    return false;
  }

  return blocks.has(normalizeBlockKey(viewerId, targetId));
}

/** Every author and reposter in a post chain, newest layer first. */
export function getPostParticipantIds(post: BlockablePost | null | undefined): string[] {
  const ids: string[] = [];
  let current = post;

  while (current) {
    if (current.authorId) {
      ids.push(current.authorId);
    }
    if (current.repostedBy?.id) {
      ids.push(current.repostedBy.id);
    }
    current = current.originalPost;
  }

  return ids;
}

/**
 * A blocked person's post is hidden from the other person, and so is a repost
 * that carries their original post or was shared by them.
 */
export function isPostFromBlockedUser(
  post: BlockablePost,
  viewerId: string | null | undefined,
  blocks: ReadonlySet<string>
): boolean {
  if (!viewerId) {
    return false;
  }

  return getPostParticipantIds(post).some((userId) =>
    isBlockedPair(viewerId, userId, blocks)
  );
}

export function canAccessProfile(
  viewerId: string,
  targetId: string,
  blocks: ReadonlySet<string>
) {
  if (viewerId === targetId) {
    return true;
  }

  return !isBlockedPair(viewerId, targetId, blocks);
}

// The followers settings mean only people who follow the target may interact,
// so they need the target's follower ids. Without them the setting fails
// closed: an unknown follower must never be treated as one.
export function canInteractWithUser(
  viewer: Viewer,
  target: Viewer,
  setting: InteractionSetting,
  blocks: ReadonlySet<string>,
  options: { targetFollowers?: ReadonlySet<string> } = {}
) {
  if (viewer.id === target.id) {
    return true;
  }

  if (isBlockedPair(viewer.id, target.id, blocks)) {
    return false;
  }

  const isTargetFollower = options.targetFollowers?.has(viewer.id) === true;

  switch (setting) {
    case "everyone":
      return true;
    case "verified-only":
      return viewer.verified;
    case "followers":
      return isTargetFollower;
    case "verified-followers":
      return viewer.verified && isTargetFollower;
    case "disabled":
      return false;
    default:
      return false;
  }
}

export function filterPostsForViewer(
  posts: ReadonlyArray<PostLike>,
  viewer: Viewer,
  options: {
    followed?: ReadonlySet<string>;
    blocks?: ReadonlySet<string>;
  } = {}
) {
  const followed = options.followed ?? new Set<string>();
  const blocks = options.blocks ?? new Set<string>();

  return posts
    .filter((post) => {
      if (post.isAd) {
        return false;
      }

      if (isPostFromBlockedUser(post, viewer.id, blocks)) {
        return false;
      }

      switch (post.visibility) {
        case "everyone":
          return true;
        case "verified-only":
          return viewer.verified;
        case "followers":
          return post.authorId === viewer.id || followed.has(post.authorId);
        case "verified-followers":
          return (
            viewer.verified &&
            (post.authorId === viewer.id || followed.has(post.authorId))
          );
        case "private":
          return post.authorId === viewer.id;
        default:
          return false;
      }
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export function getChronologicalFollowingFeed(
  posts: ReadonlyArray<PostLike>,
  options: {
    viewerId: string;
    followed: ReadonlySet<string>;
    blocks: ReadonlySet<string>;
    viewerVerified: boolean;
    showVerifiedOnly?: boolean;
  }
) {
  return posts
    .filter((post) => {
      if (post.isAd) {
        return false;
      }

      if (isPostFromBlockedUser(post, options.viewerId, options.blocks)) {
        return false;
      }

      if (!isInViewerFollowingFeed(post, options.viewerId, options.followed)) {
        return false;
      }

      if (options.showVerifiedOnly && !options.viewerVerified) {
        return false;
      }

      switch (post.visibility) {
        case "everyone":
          return true;
        case "verified-only":
          return options.viewerVerified;
        case "followers":
          return (
            post.authorId === options.viewerId ||
            options.followed.has(post.authorId)
          );
        case "verified-followers":
          return (
            options.viewerVerified &&
            (post.authorId === options.viewerId ||
              options.followed.has(post.authorId))
          );
        case "private":
          return post.authorId === options.viewerId;
        default:
          return false;
      }
    })
    // Newest first, matching the following feed and the post list rule above.
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}
