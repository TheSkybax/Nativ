import { describe, expect, it } from "vitest";
import {
  communityPeople,
  demoPeople,
  getDemoPersonProfileHref
} from "./demo-people";
import { demoUsers } from "./demo-data";

describe("demo people", () => {
  it("links demo profiles and the current viewer, but not community names", () => {
    const demoPerson = demoPeople.find((person) => person.userId === "user-2")!;
    const communityPerson = communityPeople[0];

    expect(getDemoPersonProfileHref(demoPerson, null)).toBe(
      "/profile?user=user-2"
    );
    expect(getDemoPersonProfileHref(communityPerson, null)).toBeNull();
    expect(
      getDemoPersonProfileHref(communityPerson, communityPerson.userId)
    ).toBe(`/profile?user=${communityPerson.userId}`);
  });

  it("marks every seeded demo account as a profile owner", () => {
    expect(
      demoPeople
        .filter((person) => person.hasProfile)
        .map((person) => person.userId)
    ).toEqual(demoUsers.map((user) => user.id));
  });
});
