import { describe, expect, it } from "vitest";
import {
  communityPeople,
  demoPeople,
  getDemoPersonProfileHref
} from "./demo-people";
import { demoUsers } from "./demo-data";

describe("demo people", () => {
  it("links every known person, including community names, to their profile", () => {
    const demoPerson = demoPeople.find((person) => person.userId === "user-2")!;
    const communityPerson = communityPeople[0];

    expect(getDemoPersonProfileHref(demoPerson)).toBe(
      "/profile?user=user-2"
    );
    expect(getDemoPersonProfileHref(communityPerson)).toBe(
      `/profile?user=${communityPerson.userId}`
    );
    expect(
      communityPeople.every(
        (person) =>
          getDemoPersonProfileHref(person) ===
          `/profile?user=${person.userId}`
      )
    ).toBe(true);
  });

  it("marks every seeded demo account as a profile owner", () => {
    expect(
      demoPeople
        .filter((person) => person.hasProfile)
        .map((person) => person.userId)
    ).toEqual(demoUsers.map((user) => user.id));
  });
});
