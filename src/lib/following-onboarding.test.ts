import { describe, expect, it } from "vitest";
import { buildSession } from "./auth-session";
import { createDemoFollowState } from "./follow-graph";
import { getFollowingOnboardingState } from "./following-onboarding";

const noFollows = new Set<string>();

describe("following onboarding", () => {
  it("hides the onboarding for seeded accounts that start with follows", () => {
    const maya = buildSession("maya@nativ.app");
    const studio = buildSession("studio@nativ.app");

    expect(getFollowingOnboardingState({
      followedUserIds: new Set(createDemoFollowState(maya.id).followedUserIds),
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
    expect(getFollowingOnboardingState({
      followedUserIds: new Set(createDemoFollowState(studio.id).followedUserIds),
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
  });

  it("shows the onboarding for an account that follows nobody and has no posts", () => {
    expect(getFollowingOnboardingState({
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: false, showOnboarding: true });
  });

  it("hides the onboarding once the account posts, follows someone, or searches", () => {
    expect(getFollowingOnboardingState({
      followedUserIds: noFollows,
      hasOwnPosts: true,
      isSearching: false
    })).toEqual({ followsAccounts: false, showOnboarding: false });
    expect(getFollowingOnboardingState({
      followedUserIds: new Set(["user-3"]),
      hasOwnPosts: false,
      isSearching: false
    })).toEqual({ followsAccounts: true, showOnboarding: false });
    expect(getFollowingOnboardingState({
      followedUserIds: noFollows,
      hasOwnPosts: false,
      isSearching: true
    })).toEqual({ followsAccounts: false, showOnboarding: false });
  });
});
