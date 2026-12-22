import { describe, expect, it } from "vitest";
import {
  BAN_APPEAL_MESSAGE_MAX_LENGTH,
  clearBanAppealSignIn,
  getBanAppealForBan,
  parseSiteBanAppeals,
  readBanAppealSignIn,
  readSiteBanAppeals,
  rememberBanAppealSignIn,
  SITE_BAN_APPEALS_STORAGE_KEY,
  submitBanAppeal,
  type BanAppealSessionStorage,
  type SiteBanAppeal
} from "./ban-appeals";
import {
  banAccount,
  unbanAccount,
  type SiteModerationStorage
} from "./site-moderation";
import { VERIFIED_DEMO_EMAIL, VERIFIED_DEMO_USER_ID } from "./auth-session";

const founder = {
  id: VERIFIED_DEMO_USER_ID,
  email: VERIFIED_DEMO_EMAIL,
  displayName: "Calvin M."
};
const maya = { id: "user-3", email: "maya@nativ.app", displayName: "Maya H." };
const created = {
  id: "demo-alex",
  email: "alex@example.com",
  displayName: "Alex"
};
const studio = {
  id: "user-5",
  email: "studio@nativ.app",
  displayName: "Studio North"
};
const now = new Date("2026-12-22T18:30:00.000Z");

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: SiteModerationStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    }
  };
  return { storage, data };
}

function createMemorySessionStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: BanAppealSessionStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    }
  };
  return { storage, data };
}

describe("ban appeals", () => {
  it("saves an appeal for a banned account", () => {
    const { storage } = createMemoryStorage();
    const banned = banAccount(created.id, "Spam links.", founder, storage, now);
    expect(banned.ok).toBe(true);
    if (!banned.ok) {
      throw new Error("Expected ban to pass");
    }

    const result = submitBanAppeal(
      created.id,
      "  Alex@Example.com ",
      "  Please review my ban.\r\n\r\nI will follow the rules.  ",
      storage,
      now
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected appeal to pass");
    }
    expect(result.value).toMatchObject({
      targetId: created.id,
      banId: banned.value.id,
      email: "alex@example.com",
      message: "Please review my ban.\n\nI will follow the rules.",
      createdAt: now.toISOString()
    });
    expect(result.value.id).toMatch(/^appeal-[a-z0-9][a-z0-9-]{3,79}$/);

    const appeals = readSiteBanAppeals(storage);
    expect(appeals).toEqual([result.value]);
    expect(getBanAppealForBan(appeals, banned.value.id)).toEqual(result.value);
    expect(getBanAppealForBan(appeals, "ban-other-000001")).toBeNull();
    expect(
      JSON.parse(storage.getItem(SITE_BAN_APPEALS_STORAGE_KEY) ?? "{}")
    ).toEqual({ appeals: [result.value] });

    expect(
      submitBanAppeal(created.id, "alex@example.com", "One more appeal.", storage, now)
    ).toEqual({
      ok: false,
      error: "You already sent an appeal for this ban."
    });
    expect(readSiteBanAppeals(storage)).toHaveLength(1);
  });

  it("requires a banned account, valid email, and valid appeal message", () => {
    const { storage } = createMemoryStorage();

    expect(
      submitBanAppeal(created.id, "alex@example.com", "Please review this ban.", storage, now)
    ).toEqual({
      ok: false,
      error: "This account is not banned from Nativ."
    });

    banAccount(created.id, "Spam links.", founder, storage, now);
    expect(
      submitBanAppeal("bad id", "alex@example.com", "Please review this ban.", storage, now)
    ).toEqual({ ok: false, error: "That account could not be found." });
    expect(
      submitBanAppeal(founder.id, "calvin@nativ.app", "Please review this ban.", storage, now)
    ).toEqual({ ok: false, error: "That account could not be found." });
    expect(
      submitBanAppeal(created.id, "not-an-email", "Please review this ban.", storage, now)
    ).toEqual({ ok: false, error: "Enter a valid email address." });
    expect(
      submitBanAppeal(created.id, "alex@example.com", "   ", storage, now)
    ).toEqual({ ok: false, error: "Enter an appeal message." });
    expect(
      submitBanAppeal(created.id, "alex@example.com", "Too short", storage, now)
    ).toEqual({
      ok: false,
      error: "Use at least 10 characters for your appeal."
    });
    expect(
      submitBanAppeal(
        created.id,
        "alex@example.com",
        "x".repeat(BAN_APPEAL_MESSAGE_MAX_LENGTH + 1),
        storage,
        now
      )
    ).toEqual({
      ok: false,
      error: `Use ${BAN_APPEAL_MESSAGE_MAX_LENGTH} characters or fewer for your appeal.`
    });
    expect(readSiteBanAppeals(storage)).toEqual([]);
  });

  it("allows a new appeal after a ban is removed and applied again", () => {
    const { storage } = createMemoryStorage();
    const firstBan = banAccount(created.id, "Spam links.", founder, storage, now);
    expect(firstBan.ok).toBe(true);
    if (!firstBan.ok) {
      throw new Error("Expected ban to pass");
    }
    expect(
      submitBanAppeal(created.id, "alex@example.com", "First appeal message.", storage, now).ok
    ).toBe(true);
    expect(unbanAccount(created.id, founder, storage).ok).toBe(true);

    const later = new Date("2026-12-23T18:30:00.000Z");
    const secondBan = banAccount(created.id, "New spam links.", founder, storage, later);
    expect(secondBan.ok).toBe(true);
    if (!secondBan.ok) {
      throw new Error("Expected second ban to pass");
    }
    const secondAppeal = submitBanAppeal(
      created.id,
      "alex@example.com",
      "Second appeal message.",
      storage,
      later
    );
    expect(secondAppeal.ok).toBe(true);
    if (!secondAppeal.ok) {
      throw new Error("Expected second appeal to pass");
    }
    expect(secondAppeal.value.banId).toBe(secondBan.value.id);

    const appeals = readSiteBanAppeals(storage);
    expect(appeals).toHaveLength(2);
    expect(getBanAppealForBan(appeals, firstBan.value.id)?.message).toBe(
      "First appeal message."
    );
    expect(getBanAppealForBan(appeals, secondBan.value.id)?.message).toBe(
      "Second appeal message."
    );
  });

  it("reports storage failures and missing storage", () => {
    const { storage } = createMemoryStorage();
    const banned = banAccount(created.id, "Spam links.", founder, storage, now);
    expect(banned.ok).toBe(true);

    expect(
      submitBanAppeal(created.id, "alex@example.com", "Please review this ban.", null, now)
    ).toEqual({
      ok: false,
      error: "This browser could not save your appeal. Try again."
    });

    const failingStorage: SiteModerationStorage = {
      getItem: (key) => storage.getItem(key),
      setItem: () => {
        throw new Error("quota");
      }
    };
    expect(
      submitBanAppeal(
        created.id,
        "alex@example.com",
        "Please review this ban.",
        failingStorage,
        now
      )
    ).toEqual({
      ok: false,
      error: "This browser could not save your appeal. Try again."
    });
  });

  it("parses valid appeals and drops broken entries", () => {
    const appeal: SiteBanAppeal = {
      id: "appeal-abc123-def456",
      targetId: created.id,
      banId: "ban-abc123-def456",
      email: "alex@example.com",
      message: "Please review this ban.",
      createdAt: now.toISOString()
    };

    expect(parseSiteBanAppeals("not json")).toEqual([]);
    expect(
      parseSiteBanAppeals(
        JSON.stringify({
          appeals: [
            appeal,
            appeal,
            { ...appeal, id: "bad id" },
            { ...appeal, id: "warning-abc123-def456" },
            { ...appeal, targetId: VERIFIED_DEMO_USER_ID },
            { ...appeal, targetId: "bad id" },
            { ...appeal, banId: "warning-abc123-def456" },
            { ...appeal, email: "not-an-email" },
            { ...appeal, message: "short" },
            { ...appeal, createdAt: "yesterday" }
          ]
        })
      )
    ).toEqual([appeal]);
    expect(parseSiteBanAppeals(JSON.stringify([appeal]))).toEqual([appeal]);
    expect(
      parseSiteBanAppeals(
        JSON.stringify({ appeals: [{ ...appeal, targetId: studio.id }] })
      )
    ).toEqual([{ ...appeal, targetId: studio.id }]);
    expect(readSiteBanAppeals(null)).toEqual([]);
  });

  it("remembers and clears the banned sign-in email in session storage", () => {
    const { storage, data } = createMemorySessionStorage();

    rememberBanAppealSignIn(" Maya@Nativ.app ", storage);
    expect(readBanAppealSignIn(storage)).toBe("maya@nativ.app");
    expect(
      JSON.parse(data.get("nativ-demo-ban-appeal-sign-in") ?? "{}")
    ).toEqual({ email: "maya@nativ.app" });

    rememberBanAppealSignIn("not-an-email", storage);
    expect(readBanAppealSignIn(storage)).toBe("maya@nativ.app");

    clearBanAppealSignIn(storage);
    expect(readBanAppealSignIn(storage)).toBeNull();
    expect(data.size).toBe(0);

    const { storage: broken } = createMemorySessionStorage({
      "nativ-demo-ban-appeal-sign-in": JSON.stringify({ email: 42 })
    });
    expect(readBanAppealSignIn(broken)).toBeNull();
    expect(readBanAppealSignIn(null)).toBeNull();
    expect(() => rememberBanAppealSignIn("maya@nativ.app", null)).not.toThrow();
    expect(() => clearBanAppealSignIn(null)).not.toThrow();
  });
});
