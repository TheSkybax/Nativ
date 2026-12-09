import { describe, expect, it } from "vitest";
import { demoPeople } from "./demo-people";
import { getProfileConnections } from "./profile-connections";

const horizon = {
  id: "user-3",
  followers: 1204,
  verifiedFollowers: 415,
  following: 64
};

describe("profile connections", () => {
  it("returns sample lists without the profile owner", () => {
    const connections = getProfileConnections(horizon);

    expect(connections.followers.length).toBeGreaterThan(10);
    expect(connections.following.length).toBeGreaterThan(10);
    expect(
      [...connections.followers, ...connections.following].every(
        (person) => person.userId !== horizon.id
      )
    ).toBe(true);
  });

  it("keeps only verified people in the verified follower list", () => {
    const connections = getProfileConnections(horizon);

    expect(connections.verifiedFollowers.length).toBeGreaterThan(0);
    expect(connections.verifiedFollowers.every((person) => person.verified)).toBe(true);
    expect(
      connections.verifiedFollowers.every((person) =>
        connections.followers.some((follower) => follower.userId === person.userId)
      )
    ).toBe(true);
    expect(connections.followers.some((person) => !person.verified)).toBe(true);
  });

  it("returns no people when the counts are zero", () => {
    const connections = getProfileConnections({
      id: "user-empty",
      followers: 0,
      verifiedFollowers: 0,
      following: 0
    });

    expect(connections.followers).toEqual([]);
    expect(connections.verifiedFollowers).toEqual([]);
    expect(connections.following).toEqual([]);
  });

  it("never shows more rows than the profile counts", () => {
    const connections = getProfileConnections({
      id: "user-1",
      followers: 12,
      verifiedFollowers: 8,
      following: 4
    });

    expect(connections.followers.length).toBe(12);
    expect(connections.verifiedFollowers.length).toBeLessThanOrEqual(8);
    expect(connections.following.length).toBe(4);
    expect(
      connections.verifiedFollowers.every((person) =>
        connections.followers.some((follower) => follower.userId === person.userId)
      )
    ).toBe(true);
  });

  it("puts clickable demo profiles before community names in both lists", () => {
    const connections = getProfileConnections(horizon);
    const demoCount = demoPeople.filter(
      (person) => person.hasProfile && person.userId !== horizon.id
    ).length;

    expect(connections.following.slice(0, demoCount).every((person) => person.hasProfile)).toBe(true);
    expect(connections.following.slice(demoCount).some((person) => person.hasProfile)).toBe(false);
    expect(connections.followers.slice(0, demoCount).every((person) => person.hasProfile)).toBe(true);
    expect(connections.followers.slice(demoCount).some((person) => person.hasProfile)).toBe(false);
  });

  it("returns an empty verified list when the count is zero", () => {
    const connections = getProfileConnections({
      id: "user-2",
      followers: 248,
      verifiedFollowers: 0,
      following: 91
    });

    expect(connections.followers.length).toBeGreaterThan(0);
    expect(connections.followers.every((person) => !person.verified)).toBe(true);
    expect(connections.verifiedFollowers).toEqual([]);
  });
});
