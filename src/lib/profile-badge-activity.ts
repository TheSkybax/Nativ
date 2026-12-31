import type { BadgeSlug, ProfileBadgeActivity } from "./personalization";

export type BadgeActivityPost = {
  authorId: string;
  communityId?: string;
  repostedBy?: unknown;
  originalPost?: unknown;
};

/**
 * Counts the viewer's local original posts for badge rules. Reposts are
 * ignored. Posts outside communities count as profile posts; posts inside
 * communities count as community discussion posts.
 */
export function countLocalBadgePosts(posts: readonly BadgeActivityPost[], authorId: string) {
  let postCount = 0;
  let communityDiscussionCount = 0;

  for (const post of posts) {
    if (post.authorId !== authorId || post.repostedBy || post.originalPost) {
      continue;
    }

    if (post.communityId) {
      communityDiscussionCount += 1;
    } else {
      postCount += 1;
    }
  }

  return { postCount, communityDiscussionCount };
}

export type ViewerBadgeSubscription = {
  active: boolean;
  startedAt?: string | null;
};

export type ViewerBadgeActivityInput = {
  profileId: string;
  createdAt: string;
  assignedBadgeSlugs: readonly BadgeSlug[];
  basePostCount: number;
  localPosts: readonly BadgeActivityPost[];
  commentCount: number;
  hasTodayPicture: boolean;
  subscription: ViewerBadgeSubscription;
  now?: Date;
};

function getSubscriptionDays(subscription: ViewerBadgeSubscription, now: Date) {
  if (!subscription.active || !subscription.startedAt) {
    return 0;
  }

  const startedAt = Date.parse(subscription.startedAt);
  if (!Number.isFinite(startedAt)) {
    return 0;
  }

  return Math.max(0, Math.floor((now.getTime() - startedAt) / 86_400_000));
}

/**
 * Builds the activity snapshot for the signed-in account: seeded badge
 * history plus live activity in this browser.
 */
export function getViewerBadgeActivity({
  profileId,
  createdAt,
  assignedBadgeSlugs,
  basePostCount,
  localPosts,
  commentCount,
  hasTodayPicture,
  subscription,
  now = new Date()
}: ViewerBadgeActivityInput): ProfileBadgeActivity {
  const localBadgePosts = countLocalBadgePosts(localPosts, profileId);
  const basePosts =
    Number.isFinite(basePostCount) && basePostCount > 0 ? Math.floor(basePostCount) : 0;

  return {
    createdAt,
    now,
    postCount: basePosts + localBadgePosts.postCount,
    commentCount,
    communityDiscussionCount: localBadgePosts.communityDiscussionCount,
    promptResponseCount: hasTodayPicture ? 1 : 0,
    activeSubscription: subscription.active,
    subscriptionDays: getSubscriptionDays(subscription, now),
    assignedBadgeSlugs
  };
}
