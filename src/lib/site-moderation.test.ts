import { describe, expect, it } from "vitest";
import {
  banAccount,
  canAccessModeratorTools,
  canModerateAccount,
  getBanForAccount,
  getModerationTargetError,
  getWarningsForAccount,
  isAccountBanned,
  isSiteModerator,
  parseSiteBans,
  parseSiteModeratorIds,
  parseSiteWarnings,
  readSiteBans,
  readSiteModeratorIds,
  readSiteWarnings,
  SITE_BANS_STORAGE_KEY,
  SITE_MODERATORS_STORAGE_KEY,
  SITE_WARNINGS_STORAGE_KEY,
  setSiteModeratorRole,
  unbanAccount,
  warnAccount,
  type SiteModerationStorage
} from "./site-moderation";
import { VERIFIED_DEMO_EMAIL, VERIFIED_DEMO_USER_ID } from "./auth-session";

const founder = {
  id: VERIFIED_DEMO_USER_ID,
  email: VERIFIED_DEMO_EMAIL,
  displayName: "Calvin M."
};
const maya = { id: "user-3", email: "maya@nativ.app", displayName: "Maya H." };
const studio = {
  id: "user-5",
  email: "studio@nativ.app",
  displayName: "Studio North"
};
const created = {
  id: "demo-alex",
  email: "alex@example.com",
  displayName: "Alex"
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

describe("Site Moderator roles", () => {
  it("lets only the founder assign and remove Site Moderators", () => {
    const { storage } = createMemoryStorage();

    expect(setSiteModeratorRole(maya.id, true, maya, storage)).toEqual({
      ok: false,
      error: "Only the founder account can assign Site Moderators."
    });
    expect(storage.getItem(SITE_MODERATORS_STORAGE_KEY)).toBeNull();

    const added = setSiteModeratorRole(maya.id, true, founder, storage);
    expect(added).toEqual({ ok: true, value: [maya.id] });
    expect(readSiteModeratorIds(storage)).toEqual([maya.id]);
    expect(JSON.parse(storage.getItem(SITE_MODERATORS_STORAGE_KEY) ?? "{}")).toEqual({
      moderatorIds: [maya.id]
    });

    expect(setSiteModeratorRole(maya.id, true, founder, storage)).toEqual({
      ok: true,
      value: [maya.id]
    });
    expect(setSiteModeratorRole(maya.id, false, founder, storage)).toEqual({
      ok: true,
      value: []
    });
    expect(readSiteModeratorIds(storage)).toEqual([]);
  });

  it("never makes the primary founder a Site Moderator", () => {
    const { storage } = createMemoryStorage();
    expect(setSiteModeratorRole(founder.id, true, founder, storage)).toEqual({
      ok: false,
      error: "The primary founder account always keeps admin access."
    });
    expect(setSiteModeratorRole("bad id", true, founder, storage)).toEqual({
      ok: false,
      error: "That account could not be found."
    });
  });

  it("reports storage failures", () => {
    const failingStorage: SiteModerationStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      }
    };
    expect(setSiteModeratorRole(maya.id, true, founder, failingStorage)).toEqual({
      ok: false,
      error: "This browser could not save the Site Moderator role. Try again."
    });
    expect(setSiteModeratorRole(maya.id, true, founder, null)).toEqual({
      ok: false,
      error: "This browser could not save the Site Moderator role. Try again."
    });
  });

  it("parses valid moderator ids only", () => {
    expect(
      parseSiteModeratorIds(
        JSON.stringify({
          moderatorIds: [
            maya.id,
            maya.id,
            VERIFIED_DEMO_USER_ID,
            "bad id",
            studio.id
          ]
        })
      )
    ).toEqual([maya.id, studio.id]);
    expect(parseSiteModeratorIds("not json")).toEqual([]);
    expect(parseSiteModeratorIds(JSON.stringify({ moderatorIds: "nope" }))).toEqual([]);
  });

  it("checks Site Moderator access and moderator-page access", () => {
    expect(isSiteModerator(founder, [founder.id])).toBe(false);
    expect(isSiteModerator(maya, [maya.id])).toBe(true);
    expect(isSiteModerator(maya, [studio.id])).toBe(false);
    expect(isSiteModerator(null, [maya.id])).toBe(false);

    expect(canAccessModeratorTools(founder, [])).toBe(true);
    expect(canAccessModeratorTools(maya, [maya.id])).toBe(true);
    expect(canAccessModeratorTools(maya, [])).toBe(false);
  });
});

describe("moderation targets", () => {
  it("blocks people who are not Site Moderators or the founder", () => {
    expect(canModerateAccount(created.id, studio, [maya.id])).toBe(false);
    expect(getModerationTargetError(created.id, studio, [maya.id])).toBe(
      "Only Site Moderators and the founder can warn or ban accounts."
    );
  });

  it("protects self, the founder, and moderators from Site Moderators", () => {
    const moderatorIds = [maya.id, studio.id];

    expect(getModerationTargetError(maya.id, maya, moderatorIds)).toBe(
      "You cannot warn or ban your own account."
    );
    expect(getModerationTargetError(founder.id, maya, moderatorIds)).toBe(
      "The primary founder account cannot be warned or banned."
    );
    expect(getModerationTargetError(studio.id, maya, moderatorIds)).toBe(
      "Site Moderators cannot warn or ban other moderators."
    );
    expect(getModerationTargetError(created.id, maya, moderatorIds)).toBeNull();
    expect(canModerateAccount(created.id, maya, moderatorIds)).toBe(true);
  });

  it("lets the founder act on moderators but not on self", () => {
    const moderatorIds = [maya.id];
    expect(getModerationTargetError(maya.id, founder, moderatorIds)).toBeNull();
    expect(getModerationTargetError(founder.id, founder, moderatorIds)).toBe(
      "You cannot warn or ban your own account."
    );
  });
});

describe("warnings and bans", () => {
  it("lets a Site Moderator give a warning with a reason", () => {
    const { storage } = createMemoryStorage({
      [SITE_MODERATORS_STORAGE_KEY]: JSON.stringify({ moderatorIds: [maya.id] })
    });

    const result = warnAccount(
      created.id,
      "  Keep   replies civil. ",
      maya,
      storage,
      now
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected warning to pass");
    }
    expect(result.value).toMatchObject({
      targetId: created.id,
      reason: "Keep replies civil.",
      issuedById: maya.id,
      issuedByName: "Maya H.",
      issuedAt: now.toISOString()
    });

    const warnings = readSiteWarnings(storage);
    expect(warnings).toHaveLength(1);
    expect(getWarningsForAccount(warnings, created.id)).toHaveLength(1);
    expect(getWarningsForAccount(warnings, studio.id)).toHaveLength(0);
    expect(JSON.parse(storage.getItem(SITE_WARNINGS_STORAGE_KEY) ?? "{}")).toEqual({
      warnings
    });
  });

  it("requires a valid reason and valid target for warnings", () => {
    const { storage } = createMemoryStorage({
      [SITE_MODERATORS_STORAGE_KEY]: JSON.stringify({ moderatorIds: [maya.id] })
    });

    for (const reason of ["", " ", "a", "x".repeat(241)]) {
      const result = warnAccount(created.id, reason, maya, storage, now);
      expect(result.ok).toBe(false);
    }
    expect(warnAccount(created.id, "", maya, storage, now)).toEqual({
      ok: false,
      error: "Enter a reason."
    });
    expect(warnAccount(created.id, "a", maya, storage, now)).toEqual({
      ok: false,
      error: "Use at least 2 characters for the reason."
    });
    expect(warnAccount(created.id, "x".repeat(241), maya, storage, now)).toEqual({
      ok: false,
      error: "Use 240 characters or fewer for the reason."
    });
    expect(warnAccount(created.id, "Please stop.", studio, storage, now)).toEqual({
      ok: false,
      error: "Only Site Moderators and the founder can warn or ban accounts."
    });
    expect(warnAccount(founder.id, "Please stop.", maya, storage, now)).toEqual({
      ok: false,
      error: "The primary founder account cannot be warned or banned."
    });
    expect(readSiteWarnings(storage)).toEqual([]);
  });

  it("lets a Site Moderator ban and unban an account", () => {
    const { storage } = createMemoryStorage({
      [SITE_MODERATORS_STORAGE_KEY]: JSON.stringify({ moderatorIds: [maya.id] })
    });

    const banned = banAccount(created.id, "Spam links.", maya, storage, now);
    expect(banned.ok).toBe(true);
    if (!banned.ok) {
      throw new Error("Expected ban to pass");
    }
    expect(banned.value).toMatchObject({
      targetId: created.id,
      reason: "Spam links.",
      issuedById: maya.id,
      issuedByName: "Maya H."
    });
    expect(isAccountBanned(created.id, storage)).toBe(true);
    expect(isAccountBanned(studio.id, storage)).toBe(false);
    expect(
      getBanForAccount(readSiteBans(storage), created.id)?.reason
    ).toBe("Spam links.");

    expect(banAccount(created.id, "Again.", maya, storage, now)).toEqual({
      ok: false,
      error: "This account is already banned from Nativ."
    });
    expect(warnAccount(created.id, "Careful.", maya, storage, now)).toEqual({
      ok: false,
      error: "This account is already banned from Nativ. Remove the ban first."
    });

    expect(unbanAccount(created.id, maya, storage)).toEqual({
      ok: false,
      error: "Only the founder account can remove a ban."
    });
    expect(isAccountBanned(created.id, storage)).toBe(true);

    expect(unbanAccount(created.id, founder, storage)).toEqual({
      ok: true,
      value: []
    });
    expect(isAccountBanned(created.id, storage)).toBe(false);
    expect(unbanAccount(created.id, founder, storage)).toEqual({
      ok: false,
      error: "This account is not banned."
    });
  });

  it("blocks Site Moderators from banning other moderators and the founder", () => {
    const { storage } = createMemoryStorage({
      [SITE_MODERATORS_STORAGE_KEY]: JSON.stringify({
        moderatorIds: [maya.id, studio.id]
      })
    });

    expect(banAccount(studio.id, "Conflict.", maya, storage, now)).toEqual({
      ok: false,
      error: "Site Moderators cannot warn or ban other moderators."
    });
    expect(banAccount(founder.id, "Conflict.", maya, storage, now)).toEqual({
      ok: false,
      error: "The primary founder account cannot be warned or banned."
    });
    expect(banAccount(maya.id, "Conflict.", maya, storage, now)).toEqual({
      ok: false,
      error: "You cannot warn or ban your own account."
    });
  });

  it("lets the founder ban a moderator after removing or keeping the role", () => {
    const { storage } = createMemoryStorage({
      [SITE_MODERATORS_STORAGE_KEY]: JSON.stringify({ moderatorIds: [maya.id] })
    });
    const result = banAccount(maya.id, "Removed for abuse.", founder, storage, now);
    expect(result.ok).toBe(true);
    expect(isAccountBanned(maya.id, storage)).toBe(true);
  });

  it("reports ban storage failures", () => {
    const failingStorage: SiteModerationStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      }
    };
    expect(
      banAccount(created.id, "Spam links.", founder, failingStorage, now)
    ).toEqual({
      ok: false,
      error: "This browser could not save the ban. Try again."
    });
    expect(banAccount(created.id, "Spam links.", founder, null, now)).toEqual({
      ok: false,
      error: "This browser could not save the ban. Try again."
    });
    expect(warnAccount(created.id, "Spam links.", founder, null, now)).toEqual({
      ok: false,
      error: "This browser could not save the warning. Try again."
    });
  });

  it("parses valid warnings and bans and drops broken entries", () => {
    const warning = {
      id: "warning-abc123-def456",
      targetId: created.id,
      reason: "Keep replies civil.",
      issuedById: maya.id,
      issuedByName: "Maya H.",
      issuedAt: now.toISOString()
    };
    const ban = {
      id: "ban-abc123-def456",
      targetId: studio.id,
      reason: "Spam links.",
      issuedById: founder.id,
      issuedByName: "Calvin M.",
      issuedAt: now.toISOString()
    };

    expect(parseSiteWarnings("not json")).toEqual([]);
    expect(
      parseSiteWarnings(
        JSON.stringify({
          warnings: [
            warning,
            warning,
            { ...warning, id: "bad id" },
            { ...warning, targetId: VERIFIED_DEMO_USER_ID },
            { ...warning, reason: "" },
            { ...warning, issuedAt: "yesterday" }
          ]
        })
      )
    ).toEqual([warning]);
    expect(
      parseSiteBans(
        JSON.stringify({
          bans: [
            ban,
            { ...ban, id: ban.id },
            { ...ban, id: "warning-abc123-def456" },
            { ...ban, issuedById: "bad id" }
          ]
        })
      )
    ).toEqual([ban]);
  });
});
