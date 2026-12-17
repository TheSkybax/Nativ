import { describe, expect, it } from "vitest";
import { splitPersonMentions } from "./person-mentions";

const people = [
  { userId: "user-3", displayName: "Maya H.", username: "horizon" },
  { userId: "user-4", displayName: "Field Notes", username: "fieldnotes" },
  { userId: "user-1", displayName: "Calvin M.", username: "calvinm" }
];

describe("person mentions", () => {
  it("links @handles and full display names inside text", () => {
    expect(splitPersonMentions("Ask @horizon and Maya H. about @FieldNotes.", people)).toEqual([
      { type: "text", text: "Ask " },
      { type: "person", text: "@horizon", userId: "user-3" },
      { type: "text", text: " and " },
      { type: "person", text: "Maya H.", userId: "user-3" },
      { type: "text", text: " about " },
      { type: "person", text: "@FieldNotes", userId: "user-4" },
      { type: "text", text: "." }
    ]);
  });

  it("handles mentions next to punctuation, newlines, and other mentions", () => {
    expect(
      splitPersonMentions("Thanks, Calvin M.!\n@calvinm: see Field Notes", people)
    ).toEqual([
      { type: "text", text: "Thanks, " },
      { type: "person", text: "Calvin M.", userId: "user-1" },
      { type: "text", text: "!\n" },
      { type: "person", text: "@calvinm", userId: "user-1" },
      { type: "text", text: ": see " },
      { type: "person", text: "Field Notes", userId: "user-4" }
    ]);
  });

  it("leaves unknown handles and partial name matches as plain text", () => {
    expect(
      splitPersonMentions("@nobody Mayas H. Field Notebooks @horizonx", people)
    ).toEqual([
      { type: "text", text: "@nobody Mayas H. Field Notebooks @horizonx" }
    ]);
  });

  it("returns the whole text when no people are supplied", () => {
    expect(splitPersonMentions("Ask @horizon and Maya H.", [])).toEqual([
      { type: "text", text: "Ask @horizon and Maya H." }
    ]);
    expect(splitPersonMentions("", people)).toEqual([]);
  });

  it("prefers the longest matching name", () => {
    const overlapping = [
      { userId: "user-short", displayName: "Maya", username: "maya" },
      { userId: "user-long", displayName: "Maya H.", username: "mayah" }
    ];

    expect(splitPersonMentions("Maya H. met Maya.", overlapping)).toEqual([
      { type: "person", text: "Maya H.", userId: "user-long" },
      { type: "text", text: " met " },
      { type: "person", text: "Maya", userId: "user-short" },
      { type: "text", text: "." }
    ]);
  });
});
