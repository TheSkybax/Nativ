import { describe, expect, it } from "vitest";
import {
  ACCOUNT_FIRST_SEEN_STORAGE_KEY,
  commitCreatedAccount,
  createAccountWithCredentials,
  CREATED_ACCOUNTS_STORAGE_KEY,
  isUsernameTaken,
  parseAccountFirstSeenMap,
  parseCreatedAccounts,
  readCreatedAccounts,
  rememberAccountFirstSeen,
  serializeCreatedAccounts,
  type AccountStorage,
  type CreatedAccountMap
} from "./account-creation";
import {
  buildSession,
  readStoredSessionEmail,
  SESSION_STORAGE_KEY,
  VERIFIED_DEMO_EMAIL
} from "./auth-session";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    }
  };
}

describe("demo account creation", () => {
  it("creates an unverified account with the chosen username and display name", () => {
    const result = createAccountWithCredentials(
      {
        username: "  @River_Stone ",
        displayName: "  River   Stone ",
        email: " River@Example.com ",
        password: "x"
      },
      {},
      new Date("2026-12-20T18:30:00.000Z")
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user).toMatchObject({
        id: "demo-river_stone",
        email: "river@example.com",
        username: "river_stone",
        displayName: "River Stone",
        avatar: "RS",
        verified: false,
        createdAt: "2026-12-20T18:30:00.000Z"
      });
    }
  });

  it("requires a username, display name, email, and password", () => {
    expect(
      createAccountWithCredentials({ username: "", displayName: "", email: "", password: "" })
    ).toEqual({
      ok: false,
      errors: {
        username: "Enter a username.",
        displayName: "Enter a display name.",
        email: "Enter your email.",
        password: "Enter a password."
      }
    });
  });

  it("validates the username format and display name length", () => {
    expect(
      createAccountWithCredentials({
        username: "ab",
        displayName: "A",
        email: "river@example.com",
        password: "x"
      })
    ).toEqual({
      ok: false,
      errors: { username: "Use 3 to 20 letters, numbers, or underscores." }
    });

    expect(
      createAccountWithCredentials({
        username: "bad name",
        displayName: "x".repeat(51),
        email: "river@example.com",
        password: "x"
      })
    ).toEqual({
      ok: false,
      errors: {
        username: "Use 3 to 20 letters, numbers, or underscores.",
        displayName: "Use 50 characters or fewer."
      }
    });
  });

  it("rejects reserved usernames and usernames used by another created account", () => {
    expect(isUsernameTaken("Horizon")).toBe(true);
    expect(isUsernameTaken("calvinm")).toBe(true);

    const existing: CreatedAccountMap = {
      "river@example.com": { username: "riverstone", displayName: "River Stone" }
    };
    expect(
      createAccountWithCredentials(
        {
          username: "RiverStone",
          displayName: "River Two",
          email: "river.two@example.com",
          password: "x"
        },
        existing
      )
    ).toEqual({
      ok: false,
      errors: { username: "That username is already taken." }
    });
  });

  it("rejects demo emails and emails that already have an account", () => {
    expect(
      createAccountWithCredentials({
        username: "newaccount",
        displayName: "New Account",
        email: VERIFIED_DEMO_EMAIL,
        password: "x"
      })
    ).toEqual({
      ok: false,
      errors: { email: "This email belongs to a demo account. Sign in with it instead." }
    });

    const existing: CreatedAccountMap = {
      "river@example.com": { username: "riverstone", displayName: "River Stone" }
    };
    expect(
      createAccountWithCredentials(
        {
          username: "newaccount",
          displayName: "New Account",
          email: "River@Example.com",
          password: "x"
        },
        existing
      )
    ).toEqual({
      ok: false,
      errors: { email: "An account with this email already exists. Sign in instead." }
    });
  });

  it("parses created account storage and ignores malformed entries", () => {
    const raw = serializeCreatedAccounts({
      "River@Example.com": {
        username: "riverstone",
        displayName: "River   Stone",
        createdAt: "2026-12-20T18:30:00Z"
      }
    });
    expect(parseCreatedAccounts(raw)).toEqual({
      "river@example.com": {
        username: "riverstone",
        displayName: "River Stone",
        createdAt: "2026-12-20T18:30:00.000Z"
      }
    });
    expect(
      parseCreatedAccounts(
        JSON.stringify({
          "legacy@example.com": { username: "legacy", displayName: "Legacy" },
          "bad-date@example.com": {
            username: "baddate",
            displayName: "Bad Date",
            createdAt: "not-a-date"
          },
          "short@example.com": { username: "ab", displayName: "Short" },
          "empty@example.com": { username: "validuser", displayName: "   " },
          "bad@example.com": { username: 42, displayName: "Bad" },
          "not-an-email": { username: "validuser", displayName: "Valid" }
        })
      )
    ).toEqual({
      "legacy@example.com": { username: "legacy", displayName: "Legacy" },
      "bad-date@example.com": { username: "baddate", displayName: "Bad Date" }
    });
    expect(parseCreatedAccounts("{oops")).toEqual({});
    expect(parseCreatedAccounts(null)).toEqual({});
  });
});

describe("account first-seen times", () => {
  it("records the first sign-in time once and keeps it on later sign-ins", () => {
    const storage = createMemoryStorage();

    expect(
      rememberAccountFirstSeen("demo-alex", "2026-12-20T20:00:00Z", storage)
    ).toBe("2026-12-20T20:00:00.000Z");
    expect(
      rememberAccountFirstSeen("demo-alex", "2026-12-21T09:00:00Z", storage)
    ).toBe("2026-12-20T20:00:00.000Z");
    expect(JSON.parse(storage.getItem(ACCOUNT_FIRST_SEEN_STORAGE_KEY) ?? "{}")).toEqual({
      "demo-alex": "2026-12-20T20:00:00.000Z"
    });

    expect(rememberAccountFirstSeen("demo-bad", "not-a-date", storage)).toBeTypeOf("string");
    expect(rememberAccountFirstSeen("demo-none", "2026-12-20T20:00:00Z", null)).toBe(
      "2026-12-20T20:00:00.000Z"
    );
  });

  it("ignores malformed first-seen entries", () => {
    expect(
      parseAccountFirstSeenMap(
        JSON.stringify({
          "demo-good": "2026-12-20T20:00:00Z",
          "demo-bad": "not-a-date",
          "bad id": "2026-12-20T20:00:00Z",
          "__proto__": "2026-12-20T20:00:00Z",
          "demo-number": 42
        })
      )
    ).toEqual({ "demo-good": "2026-12-20T20:00:00.000Z" });
    expect(parseAccountFirstSeenMap("[1,2]")).toEqual({});
    expect(parseAccountFirstSeenMap("{oops")).toEqual({});
    expect(parseAccountFirstSeenMap(null)).toEqual({});
  });
});

describe("created account storage", () => {
  it("saves the account identity and session together", () => {
    const result = createAccountWithCredentials(
      {
        username: "riverstone",
        displayName: "River Stone",
        email: "river@example.com",
        password: "x"
      },
      {},
      new Date("2026-12-20T18:30:00.000Z")
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const storage = createMemoryStorage();
    expect(
      commitCreatedAccount(
        result.user.email,
        { username: result.user.username, displayName: result.user.displayName },
        result.user,
        storage
      )
    ).toBe(true);
    expect(readCreatedAccounts(storage)).toEqual({
      "river@example.com": {
        username: "riverstone",
        displayName: "River Stone",
        createdAt: "2026-12-20T18:30:00.000Z"
      }
    });
    expect(readStoredSessionEmail(storage.getItem(SESSION_STORAGE_KEY))).toBe(
      "river@example.com"
    );
  });

  it("rolls back both keys when the session write fails", () => {
    const previousAccounts = serializeCreatedAccounts({
      "existing@example.com": { username: "existing", displayName: "Existing" }
    });
    const previousSession = JSON.stringify({ email: "existing@example.com" });
    const memory = createMemoryStorage({
      [CREATED_ACCOUNTS_STORAGE_KEY]: previousAccounts,
      [SESSION_STORAGE_KEY]: previousSession
    });
    let failSessionOnce = true;
    const storage: AccountStorage = {
      getItem: (key) => memory.getItem(key),
      setItem: (key, value) => {
        if (key === SESSION_STORAGE_KEY && failSessionOnce) {
          failSessionOnce = false;
          throw new Error("Storage is full.");
        }
        memory.setItem(key, value);
      },
      removeItem: (key) => memory.removeItem(key)
    };
    const session = buildSession("river@example.com", {
      username: "riverstone",
      displayName: "River Stone"
    });

    expect(
      commitCreatedAccount(
        "river@example.com",
        { username: "riverstone", displayName: "River Stone" },
        session,
        storage
      )
    ).toBe(false);
    expect(storage.getItem(CREATED_ACCOUNTS_STORAGE_KEY)).toBe(previousAccounts);
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBe(previousSession);
    expect(readCreatedAccounts(storage)).toEqual({
      "existing@example.com": { username: "existing", displayName: "Existing" }
    });
  });

  it("returns false without writing when storage is unavailable", () => {
    const session = buildSession("river@example.com");

    expect(commitCreatedAccount("river@example.com", { username: "river", displayName: "River" }, session, null)).toBe(false);
    expect(readCreatedAccounts(null)).toEqual({});
  });
});
