import { describe, expect, it } from "vitest";
import { countLocalBadgePosts, getViewerBadgeActivity } from "./profile-badge-activity";

describe("local badge post counts", () => {
  it("counts original profile posts and community posts separately", () => {
    const counts = countLocalBadgePosts(
      [
        { authorId: "user-1" },
        { authorId: "user-1" },
        { authorId: "user-1", communityId: "comm-nature" },
        { authorId: "user-2" },
        { authorId: "user-1", repostedBy: { id: "user-1" }, originalPost: { id: "post-1" } },
        { authorId: "user-1", originalPost: { id: "post-2" } }
      ],
      "user-1"
    );

    expect(counts).toEqual({ postCount: 2, communityDiscussionCount: 1 });
  });

  it("returns zero for an account with no local posts", () => {
    expect(countLocalBadgePosts([{ authorId: "user-2" }], "user-1")).toEqual({
      postCount: 0,
      communityDiscussionCount: 0
    });
  });
});

describe("viewer badge activity", () => {
  it("combines seeded history with live browser activity", () => {
    const now = new Date("2026-03-11T00:00:00Z");
    const activity = getViewerBadgeActivity({
      profileId: "user-1",
      createdAt: "2022-03-11T00:00:00Z",
      assignedBadgeSlugs: ["founder"],
      basePostCount: 10,
      localPosts: [
        { authorId: "user-1" },
        { authorId: "user-1", communityId: "comm-nature" }
      ],
      commentCount: 4,
      hasTodayPicture: true,
      subscription: { active: true, startedAt: "2026-03-08T12:00:00Z" },
      now
    });

    expect(activity).toEqual({
      createdAt: "2022-03-11T00:00:00Z",
      now,
      postCount: 11,
      commentCount: 4,
      communityDiscussionCount: 1,
      promptResponseCount: 1,
      activeSubscription: true,
      subscriptionDays: 2,
      assignedBadgeSlugs: ["founder"]
    });
  });

  it("does not count subscription days when there is no active plan", () => {
    const activity = getViewerBadgeActivity({
      profileId: "user-1",
      createdAt: "2026-03-01T00:00:00Z",
      assignedBadgeSlugs: [],
      basePostCount: 0,
      localPosts: [],
      commentCount: 0,
      hasTodayPicture: false,
      subscription: { active: false, startedAt: "2026-01-01T00:00:00Z" },
      now: new Date("2026-03-11T00:00:00Z")
    });

    expect(activity.subscriptionDays).toBe(0);
    expect(activity.promptResponseCount).toBe(0);
    expect(activity.activeSubscription).toBe(false);
  });

  it("guards invalid seeded post totals and start dates", () => {
    const activity = getViewerBadgeActivity({
      profileId: "user-1",
      createdAt: "2026-03-01T00:00:00Z",
      assignedBadgeSlugs: [],
      basePostCount: -5,
      localPosts: [{ authorId: "user-1" }],
      commentCount: 0,
      hasTodayPicture: false,
      subscription: { active: true, startedAt: "not a date" },
      now: new Date("2026-03-11T00:00:00Z")
    });

    expect(activity.postCount).toBe(1);
    expect(activity.subscriptionDays).toBe(0);
  });
});
