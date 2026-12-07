import { describe, expect, it } from "vitest";
import {
  countFollowers,
  countFollowing,
  createDemoFollowState,
  parseStoredDemoFollowState,
  resolveDemoFollowState,
  toggleDemoFollow
} from "./follow-graph";

describe("demo follow graph", () => {
  it("seeds the founder's demo follows and starts other accounts empty", () => {
    expect(createDemoFollowState("user-1").followedUserIds).toEqual([
      "user-2",
      "user-3"
    ]);
    expect(createDemoFollowState("demo-fieldnotes").followedUserIds).toEqual([]);
    expect(createDemoFollowState(null).followedUserIds).toEqual([]);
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

  it("adjusts demo counts only for changes made this session", () => {
    const founder = createDemoFollowState("user-1");
    expect(countFollowers(248, "user-2", founder)).toBe(248);
    expect(countFollowing(73, founder)).toBe(73);

    const followed = toggleDemoFollow(founder, "user-5");
    expect(countFollowers(3421, "user-5", followed)).toBe(3422);
    expect(countFollowing(73, followed)).toBe(74);

    const unfollowed = toggleDemoFollow(founder, "user-2");
    expect(countFollowers(248, "user-2", unfollowed)).toBe(247);
    expect(countFollowing(73, unfollowed)).toBe(72);

    const stranger = createDemoFollowState("demo-fieldnotes");
    expect(countFollowers(3421, "user-5", toggleDemoFollow(stranger, "user-5"))).toBe(3422);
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

  it("drops every follow when the demo account signs out", () => {
    const followed = toggleDemoFollow(createDemoFollowState("user-1"), "user-5");
    const afterSignOut = createDemoFollowState(null);

    expect(followed.followedUserIds).toContain("user-5");
    expect(afterSignOut.viewerId).toBeNull();
    expect(afterSignOut.followedUserIds).toEqual([]);
    expect(countFollowers(3421, "user-5", afterSignOut)).toBe(3421);
  });
});
