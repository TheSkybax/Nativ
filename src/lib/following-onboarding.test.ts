import { describe, expect, it } from "vitest";
import { buildSession } from "./auth-session";
import { getFollowingOnboardingState } from "./following-onboarding";

const noFollows = new Set<string>();

describe("following onboarding", () => {
  it("hides the onboarding for seeded accounts whose profile shows follows", () => {
    const maya = buildSession("maya@nativ.app");
    const studio = buildSession("studio@nativ.app");

    expect(getFollowingOnboardingState({
      viewerId: maya.id,
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
    expect(getFollowingOnboardingState({
      viewerId: studio.id,
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
  });

  it("keeps the onboarding hidden for the founder even with an emptied follow list", () => {
    const founder = buildSession("skybax14@gmail.com");

    expect(getFollowingOnboardingState({
      viewerId: founder.id,
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
  });

  it("shows the onboarding for a new account with no follows and no posts", () => {
    const newAccount = buildSession("new.friend@example.com");

    expect(getFollowingOnboardingState({
      viewerId: newAccount.id,
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: false, showOnboarding: true });
    expect(getFollowingOnboardingState({
      viewerId: null,
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: false, showOnboarding: true });
  });

  it("hides the onboarding once the account posts, follows someone, or searches", () => {
    const newAccount = buildSession("new.friend@example.com");

    expect(getFollowingOnboardingState({
      viewerId: newAccount.id,
      followedUserIds: noFollows,
      hasOwnPosts: true,
      isSearching: false
    })).toEqual({ followsAccounts: false, showOnboarding: false });
    expect(getFollowingOnboardingState({
      viewerId: newAccount.id,
      followedUserIds: new Set(["user-3"]),
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
    expect(getFollowingOnboardingState({
      viewerId: newAccount.id,
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: true
    })).toEqual({ followsAccounts: false, showOnboarding: false });
  });
});
