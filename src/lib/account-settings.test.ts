import { describe, expect, it } from "vitest";
import { buildSession, VERIFIED_DEMO_EMAIL, VERIFIED_PERSON_DEMO_EMAIL } from "./auth-session";
import { demoVerifiedCreatorAudiences } from "./demo-data";
import { demoPeople } from "./demo-people";
import { demoProfiles } from "./demo-profiles";
import {
  buildDefaultAccountNameSettings,
  formatVerifiedPersonName,
  getAccountNameMode,
  getPublicDisplayName,
  hasLargeFollowing,
  isValidFullLastName,
  isVerifiedPersonDisplayName,
  parseAccountNameSettingsMap,
  resolveAccountNameSettings,
  serializeAccountNameSettingsMap,
  validateAccountNameSettings,
  type AccountNameSettings,
  type AccountNameSettingsMap
} from "./account-settings";

describe("account name settings", () => {
  it("recognizes people, Verified Creators, and unverified members", () => {
    expect(getAccountNameMode({ displayName: "Maya H.", verified: true, verificationType: "standard" })).toBe("person");
    expect(getAccountNameMode({ displayName: "Calvin M.", verified: true, verificationType: "founder" })).toBe("person");
    expect(getAccountNameMode({ displayName: "Studio North", verified: true, verificationType: "creator" })).toBe("creator");
    expect(getAccountNameMode({ displayName: "Dragonfire", verified: false })).toBe("member");
  });

  it("splits an existing verified person name into first and last name settings", () => {
    expect(
      buildDefaultAccountNameSettings({ displayName: "Maya H.", verified: true, verificationType: "standard" })
    ).toEqual({
      mode: "person",
      firstName: "Maya",
      lastName: "H",
      lastNameStyle: "initial"
    });

    expect(
      buildDefaultAccountNameSettings({ displayName: "Dani Kim", verified: true, verificationType: "standard" })
    ).toEqual({
      mode: "person",
      firstName: "Dani",
      lastName: "Kim",
      lastNameStyle: "full"
    });
  });

  it("locks verified names and only lets a verified person change the last-name style", () => {
    const founder = {
      displayName: "Calvin M.",
      verified: true,
      verificationType: "founder",
      fullLastName: "Mercer"
    } as const;

    expect(buildDefaultAccountNameSettings(founder)).toEqual({
      mode: "person",
      firstName: "Calvin",
      lastName: "Mercer",
      lastNameStyle: "initial"
    });
    expect(
      getPublicDisplayName(founder, {
        mode: "person",
        firstName: "Changed",
        lastName: "Name",
        lastNameStyle: "full"
      })
    ).toBe("Calvin Mercer");
    expect(
      getPublicDisplayName(founder, {
        mode: "person",
        firstName: "Changed",
        lastName: "Name",
        lastNameStyle: "initial"
      })
    ).toBe("Calvin M.");
  });

  it("keeps Verified Creator names locked while unverified members can change theirs", () => {
    const creator = {
      displayName: "Studio North",
      verified: true,
      verificationType: "creator"
    } as const;
    const member = { displayName: "Dragonfire", verified: false } as const;

    expect(
      resolveAccountNameSettings(creator, { mode: "creator", displayName: "New Name" })
    ).toEqual({ mode: "creator", displayName: "Studio North" });
    expect(getPublicDisplayName(creator, { mode: "creator", displayName: "New Name" })).toBe("Studio North");
    expect(getPublicDisplayName(member, { mode: "member", displayName: "River" })).toBe("River");
  });

  it("gives the verified person demo accounts a full last name for the full-name choice", () => {
    for (const email of [VERIFIED_DEMO_EMAIL, VERIFIED_PERSON_DEMO_EMAIL]) {
      const account = buildSession(email);
      expect(account.fullLastName && isValidFullLastName(account.fullLastName), email).toBe(true);
    }
  });

  it("lets a verified person choose a full last name or a last initial", () => {
    const full: AccountNameSettings = {
      mode: "person",
      firstName: "Calvin",
      lastName: "Mercer",
      lastNameStyle: "full"
    };
    const initial: AccountNameSettings = {
      mode: "person",
      firstName: "Calvin",
      lastName: "Mercer",
      lastNameStyle: "initial"
    };

    expect(validateAccountNameSettings(full)).toEqual({});
    expect(validateAccountNameSettings(initial)).toEqual({});
    expect(formatVerifiedPersonName(full)).toBe("Calvin Mercer");
    expect(formatVerifiedPersonName(initial)).toBe("Calvin M.");
  });

  it("requires both a first name and a last name or initial for verified people", () => {
    expect(
      validateAccountNameSettings({ mode: "person", firstName: "Horizon", lastName: "", lastNameStyle: "initial" }).lastName
    ).toBe("Enter your last name.");

    expect(
      validateAccountNameSettings({ mode: "person", firstName: "Calvin", lastName: "M", lastNameStyle: "full" }).lastName
    ).toBe("Enter your full last name, or choose Last initial only.");

    expect(
      validateAccountNameSettings({ mode: "person", firstName: "C@lvin", lastName: "Mercer", lastNameStyle: "full" }).firstName
    ).toBeDefined();

    expect(isVerifiedPersonDisplayName("Horizon")).toBe(false);
    expect(isVerifiedPersonDisplayName("Maya H.")).toBe(true);
    expect(isVerifiedPersonDisplayName("Dani Kim")).toBe(true);
  });

  it("lets Verified Creators keep a pseudonym and rejects empty names", () => {
    expect(
      validateAccountNameSettings({ mode: "creator", displayName: "Studio North" })
    ).toEqual({});
    expect(
      validateAccountNameSettings({ mode: "creator", displayName: "   " }).displayName
    ).toBe("Enter a display name.");
    expect(
      getPublicDisplayName(
        { displayName: "Studio North", verified: true, verificationType: "creator" },
        { mode: "creator", displayName: "Studio North" }
      )
    ).toBe("Studio North");
  });

  it("keeps stored settings separate from malformed entries and uses the mode of the account", () => {
    const raw = serializeAccountNameSettingsMap({
      "user-1": { mode: "person", firstName: "Calvin", lastName: "Mercer", lastNameStyle: "full" },
      "user-5": { mode: "creator", displayName: "Studio North" },
      broken: { mode: "person", firstName: 3 }
    } as unknown as AccountNameSettingsMap);

    expect(Object.keys(parseAccountNameSettingsMap(raw))).toEqual(["user-1", "user-5"]);
    expect(parseAccountNameSettingsMap("{oops")).toEqual({});
  });

  it("keeps all blue-badged demo people in real-name format", () => {
    const bluePeople = demoPeople.filter(
      (person) => person.verified && person.verificationType === "standard"
    );

    expect(bluePeople.length).toBeGreaterThan(0);
    for (const person of bluePeople) {
      expect(isVerifiedPersonDisplayName(person.displayName), person.displayName).toBe(true);
    }
  });

  it("gives every green-badged creator a large following", () => {
    const creatorProfiles = demoProfiles.filter(
      (profile) => profile.account.verificationType === "creator"
    );
    const creatorPeople = demoPeople.filter(
      (person) => person.verified && person.verificationType === "creator"
    );

    expect(creatorProfiles.length).toBeGreaterThan(0);
    for (const profile of creatorProfiles) {
      const audience = demoVerifiedCreatorAudiences[profile.account.id] ?? 0;
      expect(hasLargeFollowing(audience), profile.account.displayName).toBe(true);
      expect(profile.posts.every((post) => post.author?.verificationType === "creator")).toBe(true);
    }
    for (const person of creatorPeople) {
      const audience = demoVerifiedCreatorAudiences[person.userId] ?? 0;
      expect(hasLargeFollowing(audience), person.displayName).toBe(true);
    }
  });
});
