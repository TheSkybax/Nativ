import { describe, expect, it } from "vitest";
import { getSeededFollowingIds } from "./follow-graph";
import { demoPeople } from "./demo-people";
import { normalizeBlockKey } from "./social-rules";
import {
  getProfileConnections,
  type ConnectionViewer
} from "./profile-connections";

const newViewer: ConnectionViewer = {
  id: "demo-newfriend",
  displayName: "New Friend",
  username: "newfriend",
  avatar: "NF",
  verified: false
};

describe("profile connections", () => {
  it("builds follower and following lists from the demo graph without the owner", () => {
    const connections = getProfileConnections({ targetId: "user-3" });

    expect(connections.following.length).toBeGreaterThan(0);
    expect(connections.followers.length).toBeGreaterThan(0);
    expect(
      [...connections.followers, ...connections.following].every(
        (person) => person.userId !== "user-3"
      )
    ).toBe(true);
    expect(connections.following.map((person) => person.userId)).toEqual(
      getSeededFollowingIds("user-3")
    );
    expect(
      connections.followers.every((person) =>
        demoPeople.some((known) => known.userId === person.userId)
      )
    ).toBe(true);
  });

  it("keeps only verified people in the verified follower list", () => {
    const connections = getProfileConnections({ targetId: "user-5" });

    expect(connections.verifiedFollowers.length).toBeGreaterThan(0);
    expect(connections.verifiedFollowers.every((person) => person.verified)).toBe(true);
    expect(
      connections.verifiedFollowers.every((person) =>
        connections.followers.some((follower) => follower.userId === person.userId)
      )
    ).toBe(true);
    expect(connections.followers.some((person) => !person.verified)).toBe(true);
  });

  it("lists a new viewer's follow live and keeps verified status accurate", () => {
    const before = getProfileConnections({
      targetId: "user-4",
      viewer: newViewer,
      followedUserIds: new Set()
    });
    expect(before.followers.some((person) => person.userId === newViewer.id)).toBe(false);

    const followed = getProfileConnections({
      targetId: "user-4",
      viewer: newViewer,
      followedUserIds: new Set(["user-4"])
    });
    expect(followed.followers[0]).toMatchObject({
      userId: newViewer.id,
      displayName: "New Friend"
    });
    expect(followed.verifiedFollowers.some((person) => person.userId === newViewer.id)).toBe(false);

    const verifiedViewer: ConnectionViewer = {
      ...newViewer,
      id: "demo-verified",
      displayName: "Verified New",
      verified: true,
      verificationType: "standard"
    };
    const verifiedFollow = getProfileConnections({
      targetId: "user-4",
      viewer: verifiedViewer,
      followedUserIds: new Set(["user-4"])
    });
    expect(
      verifiedFollow.verifiedFollowers.some((person) => person.userId === verifiedViewer.id)
    ).toBe(true);

    const unfollowed = getProfileConnections({
      targetId: "user-4",
      viewer: newViewer,
      followedUserIds: new Set()
    });
    expect(unfollowed.followers.some((person) => person.userId === newViewer.id)).toBe(false);
  });

  it("shows the viewer's live following list on their own profile", () => {
    const own = getProfileConnections({
      targetId: newViewer.id,
      viewer: newViewer,
      followedUserIds: new Set(["user-3", "user-5"])
    });
    expect(own.following.map((person) => person.userId)).toEqual(["user-3", "user-5"]);

    const updated = getProfileConnections({
      targetId: newViewer.id,
      viewer: newViewer,
      followedUserIds: new Set(["user-5"])
    });
    expect(updated.following.map((person) => person.userId)).toEqual(["user-5"]);
  });

  it("keeps the viewer's current name in connection rows", () => {
    const staleViewer = {
      userId: newViewer.id,
      displayName: "Old Name",
      username: newViewer.username,
      avatar: newViewer.avatar,
      hasProfile: true
    };
    const connections = getProfileConnections({
      targetId: "user-4",
      viewer: newViewer,
      followedUserIds: new Set(["user-4"]),
      extraPeople: [staleViewer]
    });

    expect(connections.followers[0]).toMatchObject({
      userId: newViewer.id,
      displayName: "New Friend"
    });
  });

  it("returns no connections for a new account that follows nobody", () => {
    const connections = getProfileConnections({
      targetId: newViewer.id,
      viewer: newViewer,
      followedUserIds: new Set()
    });

    expect(connections).toEqual({
      followers: [],
      verifiedFollowers: [],
      following: []
    });
  });

  it("hides blocked people from follower and following lists", () => {
    const following = getProfileConnections({
      targetId: newViewer.id,
      viewer: newViewer,
      followedUserIds: new Set(["user-3", "user-5"]),
      blocks: new Set(["demo-newfriend:user-3"])
    });
    expect(following.following.map((person) => person.userId)).toEqual(["user-5"]);

    const baseline = getProfileConnections({
      targetId: "user-4",
      viewer: newViewer,
      followedUserIds: new Set()
    });
    const blockedFollower = baseline.followers.find(
      (person) => person.userId !== newViewer.id
    );
    expect(blockedFollower).toBeDefined();

    const followers = getProfileConnections({
      targetId: "user-4",
      viewer: newViewer,
      followedUserIds: new Set(),
      blocks: new Set([normalizeBlockKey(newViewer.id, blockedFollower!.userId)])
    });
    expect(
      followers.followers.some((person) => person.userId === blockedFollower!.userId)
    ).toBe(false);
    expect(
      followers.verifiedFollowers.some((person) => person.userId === blockedFollower!.userId)
    ).toBe(false);
  });

  it("resolves session profiles that are not seeded demo people", () => {
    const invited = {
      userId: "demo-invited",
      displayName: "Invited Person",
      username: "invited",
      avatar: "IP",
      hasProfile: true
    };
    const connections = getProfileConnections({
      targetId: newViewer.id,
      viewer: newViewer,
      followedUserIds: new Set(["demo-invited"]),
      extraPeople: [invited]
    });

    expect(connections.following.map((person) => person.displayName)).toEqual([
      "Invited Person"
    ]);
  });
});
