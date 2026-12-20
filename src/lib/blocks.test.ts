import { describe, expect, it } from "vitest";
import {
  blockUserInMap,
  buildBlockedPairKeys,
  getBlockedIdsForUser,
  hasBlockedUser,
  parseBlockMap,
  serializeBlockMap,
  unblockUserInMap
} from "./blocks";
import { isPostFromBlockedUser } from "./social-rules";

describe("block records", () => {
  it("round-trips block lists and drops malformed entries", () => {
    const map = { "user-1": ["user-2", "user-3"], "user-4": ["user-5"] };

    expect(parseBlockMap(serializeBlockMap(map))).toEqual(map);
    expect(parseBlockMap(null)).toEqual({});
    expect(parseBlockMap("not json")).toEqual({});
    expect(parseBlockMap("[]")).toEqual({});

    const unsafe: unknown = JSON.parse(
      '{"__proto__":["bad"],"constructor":["bad"],"user-1":["user-2","user-2","user-1","",4,"user-3"],"user-4":"nope"}'
    );
    const parsed = parseBlockMap(JSON.stringify(unsafe));
    expect(parsed).toEqual({ "user-1": ["user-2", "user-3"] });
    expect(Object.prototype.hasOwnProperty.call(parsed, "__proto__")).toBe(false);
  });

  it("adds and removes blocks without duplicating or blocking yourself", () => {
    const start = {};
    expect(blockUserInMap(start, "user-1", "user-1")).toBe(start);
    expect(blockUserInMap(start, "user-1", "")).toBe(start);

    const once = blockUserInMap(start, "user-1", "user-2");
    expect(once).toEqual({ "user-1": ["user-2"] });
    expect(blockUserInMap(once, "user-1", "user-2")).toBe(once);
    expect(getBlockedIdsForUser(once, "user-1")).toEqual(["user-2"]);

    const removed = unblockUserInMap(once, "user-1", "user-2");
    expect(removed).toEqual({});
    expect(unblockUserInMap(removed, "user-1", "user-2")).toBe(removed);
    expect(hasBlockedUser(once, "user-2", "user-1")).toBe(false);
    expect(hasBlockedUser(once, "user-1", "user-2")).toBe(true);
  });

  it("builds mutual pair keys from both sides of a block", () => {
    const map = { "user-1": ["user-2"], "user-4": ["user-3"] };

    expect([...buildBlockedPairKeys(map, "user-1")].sort()).toEqual(["user-1:user-2"]);
    expect([...buildBlockedPairKeys(map, "user-2")].sort()).toEqual(["user-1:user-2"]);
    expect([...buildBlockedPairKeys(map, "user-3")].sort()).toEqual(["user-3:user-4"]);
    expect([...buildBlockedPairKeys(map, null)]).toEqual([]);
  });

  it("hides blocked authors, their reposts, and reposts of their posts", () => {
    const blocks = new Set(["user-1:user-2"]);
    const repostOfBlocked = {
      authorId: "user-3",
      originalPost: { authorId: "user-2", visibility: "everyone" }
    };
    const blockedRepost = {
      authorId: "user-3",
      repostedBy: { id: "user-2" },
      originalPost: { authorId: "user-4" }
    };
    const visible = { authorId: "user-3" };

    expect(isPostFromBlockedUser({ authorId: "user-2" }, "user-1", blocks)).toBe(true);
    expect(isPostFromBlockedUser(repostOfBlocked, "user-1", blocks)).toBe(true);
    expect(isPostFromBlockedUser(blockedRepost, "user-1", blocks)).toBe(true);
    expect(isPostFromBlockedUser(visible, "user-1", blocks)).toBe(false);
    expect(isPostFromBlockedUser({ authorId: "user-2" }, "user-3", blocks)).toBe(false);
    expect(isPostFromBlockedUser({ authorId: "user-2" }, null, blocks)).toBe(false);
  });
});
