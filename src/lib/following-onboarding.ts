import { getSeededFollowingTotal } from "./demo-profiles";
import { countFollowing } from "./follow-graph";

export type FollowingOnboardingState = {
  /** The account follows someone, by its profile total or this session's follows. */
  followsAccounts: boolean;
  /** True only for an account that follows nobody and has no own posts to show. */
  showOnboarding: boolean;
};

/**
 * Follows are read the same way the profile page shows them: the seeded
 * profile total plus the session's follow changes. "Follow some friends"
 * belongs only to accounts that follow nobody and have no posts of their own.
 */
export function getFollowingOnboardingState(options: {
  viewerId: string | null | undefined;
  followedUserIds: ReadonlySet<string>;
  hasOwnPosts: boolean;
  isSearching: boolean;
}): FollowingOnboardingState {
  const followedCount = options.viewerId
    ? countFollowing(getSeededFollowingTotal(options.viewerId), {
        viewerId: options.viewerId,
        followedUserIds: [...options.followedUserIds]
      })
    : 0;
  const followsAccounts = followedCount > 0;

  return {
    followsAccounts,
    showOnboarding:
      !options.isSearching && !followsAccounts && !options.hasOwnPosts
  };
}
