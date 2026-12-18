export type FollowingOnboardingState = {
  /** The account follows someone in this session. */
  followsAccounts: boolean;
  /** True only for an account that follows nobody and has no own posts to show. */
  showOnboarding: boolean;
};

/**
 * Follows are read from the live follow graph: seeded accounts start with
 * their seeded follows, new accounts start empty. "Follow some friends"
 * belongs only to accounts that follow nobody and have no posts of their own.
 */
export function getFollowingOnboardingState(options: {
  followedUserIds: ReadonlySet<string>;
  hasOwnPosts: boolean;
  isSearching: boolean;
}): FollowingOnboardingState {
  const followsAccounts = options.followedUserIds.size > 0;

  return {
    followsAccounts,
    showOnboarding:
      !options.isSearching && !followsAccounts && !options.hasOwnPosts
  };
}
