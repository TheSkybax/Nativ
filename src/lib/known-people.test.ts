import { describe, expect, it } from "vitest";
import { buildSession, VERIFIED_DEMO_EMAIL } from "./auth-session";
import { communityPeople } from "./demo-people";
import { demoProfiles, resolveProfileQuery } from "./demo-profiles";
import { getKnownPeople, getSessionProfiles } from "./known-people";
import { getProfileHref } from "./profile-href";

describe("known people and session profiles", () => {
  it("links every profile query with an encoded user id", () => {
    expect(getProfileHref("user-4")).toBe("/profile?user=user-4");
    expect(getProfileHref("demo-new friend")).toBe(
      "/profile?user=demo-new%20friend"
    );
  });

  it("adds community names to every profile route", () => {
    const session = getSessionProfiles(
      demoProfiles,
      buildSession(VERIFIED_DEMO_EMAIL)
    );

    expect(session.viewerProfile.account.id).toBe("user-1");
    expect(
      resolveProfileQuery(session.profiles, communityPeople[0].userId)?.account
        .displayName
    ).toBe(communityPeople[0].displayName);
    expect(
      resolveProfileQuery(session.profiles, "mayachen")?.account.displayName
    ).toBe("Maya Chen");
    expect(resolveProfileQuery(session.profiles, "no-such-person")).toBeUndefined();
    expect(
      session.profiles.filter((profile) => profile.account.id === "user-1")
    ).toHaveLength(1);
  });

  it("derives a viewer profile for a new account and keeps profiles unique", () => {
    const session = getSessionProfiles(
      demoProfiles,
      buildSession("new.friend@example.com")
    );

    expect(session.viewerProfile.account.id).toBe("demo-newfriend");
    expect(session.viewerProfile.account.displayName).toBe("New Friend");
    expect(
      resolveProfileQuery(session.profiles, "newfriend")?.account.id
    ).toBe("demo-newfriend");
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

  it("applies Founder badge grants to the seal and profile badge", () => {
    const session = getSessionProfiles(
      demoProfiles,
      buildSession("viewer@example.com"),
      ["user-4", "demo-viewer"]
    );
    const fieldNotes = resolveProfileQuery(session.profiles, "user-4");

    expect(fieldNotes?.account.verified).toBe(true);
    expect(fieldNotes?.account.verificationType).toBe("founder");
    expect(fieldNotes?.badges[0]?.slug).toBe("founder");
    expect(fieldNotes?.visibleBadgeSlugs[0]).toBe("founder");
    expect(session.viewerProfile.account.verificationType).toBe("founder");
    expect(session.viewerProfile.visibleBadgeSlugs).toContain("founder");

    const maya = resolveProfileQuery(session.profiles, "user-3");
    expect(maya?.account.verificationType).toBe("standard");
    expect(maya?.badges.some((badge) => badge.slug === "founder")).toBe(false);
  });

  it("returns granted seeded profiles to their base verification when a grant ends", () => {
    const granted = getSessionProfiles(
      demoProfiles,
      buildSession(VERIFIED_DEMO_EMAIL),
      ["user-4"]
    );
    const revoked = getSessionProfiles(
      demoProfiles,
      buildSession(VERIFIED_DEMO_EMAIL),
      []
    );

    const grantedProfile = resolveProfileQuery(granted.profiles, "user-4");
    const revokedProfile = resolveProfileQuery(revoked.profiles, "user-4");
    expect(grantedProfile?.account.verificationType).toBe("founder");
    expect(revokedProfile?.account.verified).toBe(false);
    expect(revokedProfile?.account.verificationType).toBeUndefined();
    expect(revokedProfile?.badges.some((badge) => badge.slug === "founder")).toBe(false);
  });

  it("offers the same people for mention linking, including the viewer", () => {
    const people = getKnownPeople({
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
          userId: "user-1",
          displayName: "Calvin Custom",
          username: "calvinm"
        })
      ])
    );
  });
});
