import { describe, expect, it } from "vitest";
import { demoPeople } from "./demo-people";
import {
  createDemoFollowState,
  getEffectiveFollowingIds,
  getFollowerIds,
  getSeededFollowingIds,
  parseStoredDemoFollowState,
  resolveDemoFollowState,
  toggleDemoFollow
} from "./follow-graph";

describe("demo follow graph", () => {
  it("seeds the founder's follows and gives known accounts seeded follows", () => {
    expect(createDemoFollowState("user-1").followedUserIds).toEqual([
      "user-2",
      "user-3"
    ]);
    expect(createDemoFollowState("user-3").followedUserIds.length).toBeGreaterThan(0);
    expect(createDemoFollowState("user-5").followedUserIds.length).toBeGreaterThan(0);
    expect(createDemoFollowState("demo-fieldnotes").followedUserIds).toEqual([]);
    expect(createDemoFollowState(null).followedUserIds).toEqual([]);
  });

  it("seeds follows only between known people and never follows yourself", () => {
    const knownIds = new Set(demoPeople.map((person) => person.userId));

    for (const person of demoPeople) {
      const seeded = getSeededFollowingIds(person.userId);
      expect(seeded.length, person.displayName).toBeGreaterThan(0);
      expect(seeded.includes(person.userId), person.displayName).toBe(false);
      expect(seeded.every((userId) => knownIds.has(userId)), person.displayName).toBe(true);
    }
  });

  it("follows and unfollows an account, and never follows yourself", () => {
    const initial = createDemoFollowState("demo-fieldnotes");
    const followed = toggleDemoFollow(initial, "user-5");
    expect(followed.followedUserIds).toEqual(["user-5"]);

    const unfollowed = toggleDemoFollow(followed, "user-5");
    expect(unfollowed.followedUserIds).toEqual([]);
    expect(toggleDemoFollow(followed, "demo-fieldnotes")).toBe(followed);
    expect(toggleDemoFollow(createDemoFollowState(null), "user-5").followedUserIds).toEqual([]);
  });

  it("reads the viewer's live follows and other accounts' seeded follows", () => {
    const founder = createDemoFollowState("user-1");

    expect(getEffectiveFollowingIds("user-1", founder)).toEqual(["user-2", "user-3"]);
    expect(
      getEffectiveFollowingIds("user-1", { viewerId: "user-1", followedUserIds: [] })
    ).toEqual([]);
    expect(
      getEffectiveFollowingIds("user-2", { viewerId: "user-1", followedUserIds: [] })
    ).toEqual(getSeededFollowingIds("user-2"));
  });

  it("updates follower lists when the viewer follows or unfollows", () => {
    const founder = createDemoFollowState("user-1");

    expect(getFollowerIds("user-5", founder)).not.toContain("user-1");

    const followed = toggleDemoFollow(founder, "user-5");
    expect(getFollowerIds("user-5", followed)[0]).toBe("user-1");
    expect(getFollowerIds("user-5", followed)).toContain("user-3");

    const unfollowed = toggleDemoFollow(followed, "user-5");
    expect(getFollowerIds("user-5", unfollowed)).not.toContain("user-1");

    expect(getFollowerIds("user-2", founder)).toContain("user-1");
    const founderUnfollowsUser2 = toggleDemoFollow(founder, "user-2");
    expect(getFollowerIds("user-2", founderUnfollowsUser2)).not.toContain("user-1");
  });

  it("lists a new viewer as a follower of the account they follow", () => {
    const stranger = createDemoFollowState("demo-fieldnotes");
    const followed = toggleDemoFollow(stranger, "user-5");

    expect(getFollowerIds("user-5", followed)[0]).toBe("demo-fieldnotes");
    expect(getFollowerIds("user-5", followed)).not.toContain("user-1");
  });

  it("restores stored follows only for the same viewer", () => {
    const raw = JSON.stringify({
      viewerId: "demo-fieldnotes",
      followedUserIds: ["user-5"]
    });

    expect(parseStoredDemoFollowState(raw)).toEqual({
      viewerId: "demo-fieldnotes",
      followedUserIds: ["user-5"]
    });
    expect(resolveDemoFollowState("demo-fieldnotes", raw).followedUserIds).toEqual(["user-5"]);
    expect(resolveDemoFollowState("user-1", raw).followedUserIds).toEqual(["user-2", "user-3"]);
    expect(resolveDemoFollowState(null, raw)).toEqual({
      viewerId: null,
      followedUserIds: []
    });
  });

  it("ignores malformed stored follows", () => {
    expect(parseStoredDemoFollowState(null)).toBeNull();
    expect(parseStoredDemoFollowState("not json")).toBeNull();
    expect(parseStoredDemoFollowState("{\"viewerId\":42}")).toBeNull();
    expect(
      parseStoredDemoFollowState("{\"viewerId\":\"user-1\",\"followedUserIds\":[1]}")
    ).toBeNull();
  });

  it("drops every live follow when the demo account signs out", () => {
    const followed = toggleDemoFollow(createDemoFollowState("user-1"), "user-5");
    const afterSignOut = createDemoFollowState(null);

    expect(followed.followedUserIds).toContain("user-5");
    expect(afterSignOut.viewerId).toBeNull();
    expect(afterSignOut.followedUserIds).toEqual([]);
    expect(getFollowerIds("user-5", afterSignOut)).not.toContain("user-1");
  });
});
