import { describe, expect, it } from "vitest";
import { buildSession } from "./auth-session";
import { communityPeople } from "./demo-people";
import { demoProfiles, resolveProfileQuery } from "./demo-profiles";
import { getKnownPeople, getSessionProfiles } from "./known-people";
import { getProfileHref } from "./profile-href";

const invites = [
  {
    invites: [
      { userId: "demo-newfriend", email: "new.friend@example.com" }
    ]
  }
];

describe("known people and session profiles", () => {
  it("links every profile query with an encoded user id", () => {
    expect(getProfileHref("user-4")).toBe("/profile?user=user-4");
    expect(getProfileHref("demo-new friend")).toBe(
      "/profile?user=demo-new%20friend"
    );
  });

  it("adds community names and invited people to every profile route", () => {
    const session = getSessionProfiles(
      demoProfiles,
      invites,
      buildSession("skybax14@gmail.com")
    );

    expect(session.viewerProfile.account.id).toBe("user-1");
    expect(
      resolveProfileQuery(session.profiles, communityPeople[0].userId)?.account
        .displayName
    ).toBe(communityPeople[0].displayName);
    expect(
      resolveProfileQuery(session.profiles, "new.friend@example.com")
    ).toBeUndefined();
    expect(
      resolveProfileQuery(session.profiles, "demo-newfriend")?.account
    ).toMatchObject({
      displayName: "New Friend",
      username: "newfriend"
    });
    expect(
      resolveProfileQuery(session.profiles, "newfriend")?.account.id
    ).toBe("demo-newfriend");
  });

  it("derives a viewer profile for an invited account and keeps profiles unique", () => {
    const invite = { userId: "demo-newfriend", email: "new.friend@example.com" };
    const duplicateInvites = [
      { invites: [invite, invite] },
      { invites: [invite] }
    ];
    const session = getSessionProfiles(
      demoProfiles,
      duplicateInvites,
      buildSession("new.friend@example.com")
    );

    expect(session.viewerProfile.account.id).toBe("demo-newfriend");
    expect(
      session.profiles.filter(
        (profile) => profile.account.id === "demo-newfriend"
      )
    ).toHaveLength(1);
    expect(
      session.profiles.some(
        (profile) => profile.account.id === "liker-maya"
      )
    ).toBe(true);
  });

  it("offers the same people for mention linking, including invites and the viewer", () => {
    const people = getKnownPeople(invites, {
      userId: "user-1",
      displayName: "Calvin Custom",
      username: "calvinm"
    });

    expect(people).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userId: "liker-maya",
          displayName: "Maya Chen",
          username: "mayachen"
        }),
        expect.objectContaining({
          userId: "demo-newfriend",
          displayName: "New Friend",
          username: "newfriend"
        }),
        expect.objectContaining({
          userId: "user-1",
          displayName: "Calvin Custom",
          username: "calvinm"
        })
      ])
    );
    expect(
      people.filter((person) => person.userId === "demo-newfriend")
    ).toHaveLength(1);
  });
});
