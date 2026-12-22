import { describe, expect, it } from "vitest";
import {
  VERIFIED_CREATOR_DEMO_EMAIL,
  VERIFIED_DEMO_EMAIL,
  VERIFIED_DEMO_USER_ID,
  VERIFIED_PERSON_DEMO_EMAIL
} from "./auth-session";
import { demoUsers } from "./demo-data";
import {
  applyFounderGrantToActor,
  FOUNDER_GRANTS_STORAGE_KEY,
  getAdminAccounts,
  isFounderAdmin,
  parseFounderGrantIds,
  readFounderGrantIds,
  serializeFounderGrantIds,
  setFounderBadgeGrant,
  type FounderGrantStorage
} from "./founder-admin";

const founder = { id: VERIFIED_DEMO_USER_ID, email: VERIFIED_DEMO_EMAIL };
const maya = { id: "user-3", email: VERIFIED_PERSON_DEMO_EMAIL };
const studio = { id: "user-5", email: VERIFIED_CREATOR_DEMO_EMAIL };

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: FounderGrantStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    }
  };
  return { storage, data };
}

describe("isFounderAdmin", () => {
  it("allows only Calvin's primary founder account", () => {
    expect(isFounderAdmin(founder)).toBe(true);
    expect(isFounderAdmin({ id: VERIFIED_DEMO_USER_ID, email: "CALVIN@nativ.app" })).toBe(true);
    expect(isFounderAdmin(maya)).toBe(false);
    expect(isFounderAdmin(studio)).toBe(false);
    expect(isFounderAdmin({ id: "user-4", email: "fieldnotes@nativ.app" })).toBe(false);
    expect(isFounderAdmin(null)).toBe(false);
    expect(isFounderAdmin(undefined)).toBe(false);
  });

  it("denies other accounts even when a Founder badge grant exists", () => {
    const grants = ["user-3", "user-4"];
    const verifiedMaya = applyFounderGrantToActor(
      { verified: true, verificationType: "standard" as const },
      maya.id,
      grants
    );

    expect(verifiedMaya.verificationType).toBe("founder");
    expect(isFounderAdmin(maya)).toBe(false);
  });
});

describe("founder grant storage", () => {
  it("parses only valid, unique, non-primary account ids", () => {
    expect(parseFounderGrantIds(null)).toEqual([]);
    expect(parseFounderGrantIds("not json")).toEqual([]);
    expect(parseFounderGrantIds('{"grantedAccountIds":"user-4"}')).toEqual([]);
    expect(
      parseFounderGrantIds(
        JSON.stringify({
          grantedAccountIds: [
            "user-4",
            VERIFIED_DEMO_USER_ID,
            "user-4",
            "__proto__",
            "bad id",
            42
          ]
        })
      )
    ).toEqual(["user-4"]);
    expect(parseFounderGrantIds(JSON.stringify(["user-2"]))).toEqual(["user-2"]);
  });

  it("lets only the founder grant and revoke Founder badges", () => {
    const { storage } = createMemoryStorage();

    expect(
      setFounderBadgeGrant("user-4", true, maya, storage)
    ).toEqual({
      ok: false,
      error: "Only the founder account can change Founder badges."
    });
    expect(readFounderGrantIds(storage)).toEqual([]);

    const granted = setFounderBadgeGrant("user-4", true, founder, storage);
    expect(granted).toEqual({ ok: true, value: ["user-4"] });
    expect(
      JSON.parse(storage.getItem(FOUNDER_GRANTS_STORAGE_KEY) ?? "")
    ).toEqual({ grantedAccountIds: ["user-4"] });
    expect(readFounderGrantIds(storage)).toEqual(["user-4"]);

    expect(setFounderBadgeGrant("user-4", true, founder, storage)).toEqual({
      ok: true,
      value: ["user-4"]
    });

    expect(setFounderBadgeGrant("user-4", false, founder, storage)).toEqual({
      ok: true,
      value: []
    });
    expect(readFounderGrantIds(storage)).toEqual([]);
  });

  it("does not let the founder revoke the primary founder badge", () => {
    const { storage } = createMemoryStorage();
    expect(setFounderBadgeGrant(VERIFIED_DEMO_USER_ID, false, founder, storage)).toEqual({
      ok: false,
      error: "The primary founder account always keeps its Founder badge."
    });
    expect(
      setFounderBadgeGrant(VERIFIED_DEMO_USER_ID, true, founder, storage)
    ).toEqual({
      ok: false,
      error: "The primary founder account always keeps its Founder badge."
    });
  });

  it("rejects bad ids and reports storage failures", () => {
    const { storage } = createMemoryStorage();
    expect(setFounderBadgeGrant("bad id", true, founder, storage)).toEqual({
      ok: false,
      error: "That account could not be found."
    });

    const failingStorage: FounderGrantStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      }
    };
    expect(setFounderBadgeGrant("user-4", true, founder, failingStorage)).toEqual({
      ok: false,
      error: "This browser could not save the Founder badge. Try again."
    });
    expect(setFounderBadgeGrant("user-4", true, founder, null)).toEqual({
      ok: false,
      error: "This browser could not save the Founder badge. Try again."
    });
  });

  it("serializes grants in a versioned wrapper", () => {
    expect(
      parseFounderGrantIds(serializeFounderGrantIds(["user-2", "user-6"]))
    ).toEqual(["user-2", "user-6"]);
  });
});

describe("applyFounderGrantToActor", () => {
  it("turns a granted account into a Founder without changing the base record", () => {
    const base = { verified: false, verificationType: undefined };
    expect(applyFounderGrantToActor(base, "user-4", ["user-4"])).toEqual({
      verified: true,
      verificationType: "founder"
    });
    expect(base).toEqual({ verified: false, verificationType: undefined });
    expect(applyFounderGrantToActor(base, "user-4", [])).toBe(base);
    expect(
      applyFounderGrantToActor(
        { verified: true, verificationType: "standard" as const },
        "user-3",
        ["user-4"]
      )
    ).toEqual({ verified: true, verificationType: "standard" });
  });

  it("keeps an existing founder seal unchanged", () => {
    const baseFounder = { verified: true, verificationType: "founder" as const };
    expect(applyFounderGrantToActor(baseFounder, "user-1", [])).toBe(baseFounder);
    expect(applyFounderGrantToActor(baseFounder, "user-1", ["user-1"])).toBe(
      baseFounder
    );
  });
});

describe("getAdminAccounts", () => {
  it("lists demo accounts with the primary founder first", () => {
    const accounts = getAdminAccounts([], {}, {});

    expect(accounts).toHaveLength(demoUsers.length);
    expect(accounts[0]).toMatchObject({
      id: VERIFIED_DEMO_USER_ID,
      displayName: "Calvin M.",
      email: VERIFIED_DEMO_EMAIL,
      isPrimaryFounder: true,
      hasFounderBadge: true,
      founderGranted: false
    });
    expect(accounts.find((account) => account.id === "user-3")).toMatchObject({
      email: VERIFIED_PERSON_DEMO_EMAIL,
      baseVerified: true,
      baseVerificationType: "standard",
      founderGranted: false,
      hasFounderBadge: false
    });
    expect(accounts.find((account) => account.id === "user-4")).toMatchObject({
      displayName: "Field Notes",
      founderGranted: false,
      hasFounderBadge: false
    });
  });

  it("applies grants to demo accounts without changing base verification", () => {
    const accounts = getAdminAccounts(["user-4"], {}, {});
    const fieldNotes = accounts.find((account) => account.id === "user-4");

    expect(fieldNotes).toMatchObject({
      founderGranted: true,
      hasFounderBadge: true,
      baseVerified: false
    });
    expect(accounts.find((account) => account.id === "user-3")).toMatchObject({
      founderGranted: false,
      hasFounderBadge: false,
      baseVerified: true,
      baseVerificationType: "standard"
    });
  });

  it("includes accounts created in this browser and email-only accounts", () => {
    const accounts = getAdminAccounts(
      ["demo-newperson"],
      {
        "new.person@example.com": {
          username: "newperson",
          displayName: "New Person",
          createdAt: "2026-11-01T10:00:00.000Z"
        }
      },
      { "demo-walker": "2026-11-02T10:00:00.000Z" }
    );

    expect(accounts.find((account) => account.id === "demo-newperson")).toMatchObject({
      username: "newperson",
      displayName: "New Person",
      email: "new.person@example.com",
      source: "created",
      founderGranted: true,
      hasFounderBadge: true
    });
    expect(accounts.find((account) => account.id === "demo-walker")).toMatchObject({
      username: "walker",
      displayName: "Walker",
      source: "local",
      email: undefined,
      founderGranted: false,
      hasFounderBadge: false
    });
  });

  it("keeps the primary founder marked even if a grant id names it", () => {
    const accounts = getAdminAccounts(["user-1"], {}, {});
    expect(accounts[0]).toMatchObject({
      isPrimaryFounder: true,
      founderGranted: false,
      hasFounderBadge: true
    });
  });
});
