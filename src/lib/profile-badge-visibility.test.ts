import { describe, expect, it } from "vitest";
import {
  PROFILE_HIDDEN_BADGES_STORAGE_KEY,
  parseProfileHiddenBadges,
  readProfileHiddenBadges,
  writeProfileHiddenBadges
} from "./profile-badge-visibility";

function createStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    }
  };
}

describe("profile badge visibility storage", () => {
  it("saves hidden badge slugs per account and leaves other accounts alone", () => {
    const storage = createStorage();

    writeProfileHiddenBadges("user-1", ["first-post", "ad-free-supporter"], storage);
    writeProfileHiddenBadges("user-2", ["posts-100"], storage);
    writeProfileHiddenBadges("user-2", [], storage);

    expect(readProfileHiddenBadges("user-1", storage)).toEqual(["first-post", "ad-free-supporter"]);
    expect(readProfileHiddenBadges("user-2", storage)).toEqual([]);
    expect(readProfileHiddenBadges("user-3", storage)).toEqual([]);
    expect(JSON.parse(storage.getItem(PROFILE_HIDDEN_BADGES_STORAGE_KEY) ?? "{}")).toEqual({
      "user-1": ["first-post", "ad-free-supporter"]
    });
  });

  it("drops unknown badge slugs and duplicate entries", () => {
    expect(parseProfileHiddenBadges(JSON.stringify({
      "user-1": ["first-post", "first-post", "not-a-badge", 42, null],
      "user-2": "first-post",
      "__proto__": ["first-post"]
    }))).toEqual({ "user-1": ["first-post"] });
  });

  it("ignores broken or missing storage data", () => {
    expect(parseProfileHiddenBadges(null)).toEqual({});
    expect(parseProfileHiddenBadges("not json")).toEqual({});
    expect(parseProfileHiddenBadges("[]")).toEqual({});
    expect(readProfileHiddenBadges("user-1", createStorage({
      [PROFILE_HIDDEN_BADGES_STORAGE_KEY]: "{bad"
    }))).toEqual([]);
    expect(readProfileHiddenBadges("user-1", null)).toEqual([]);
  });

  it("ignores unsafe profile ids", () => {
    const storage = createStorage();

    writeProfileHiddenBadges(" __proto__ ", ["first-post"], storage);
    writeProfileHiddenBadges("constructor", ["first-post"], storage);

    expect(storage.getItem(PROFILE_HIDDEN_BADGES_STORAGE_KEY)).toBeNull();
  });
});
