import { describe, expect, it } from "vitest";
import {
  contentFilterOptions,
  isContentFilterActive,
  matchesContentFilter,
  toggleContentFilter
} from "./following-filters";

describe("following content filters", () => {
  it("offers text, photo, and poll without a separate long-form type", () => {
    expect(contentFilterOptions).toEqual(["text", "photo", "poll"]);
  });

  it("leaves the type chips clear while All content is active", () => {
    expect(contentFilterOptions.every((type) => !isContentFilterActive("all", type))).toBe(true);
    expect(contentFilterOptions.every((type) => matchesContentFilter("all", type))).toBe(true);
  });

  it("narrows from All content to the chosen type", () => {
    expect(toggleContentFilter("all", "photo")).toEqual(["photo"]);
    expect(isContentFilterActive(["photo"], "photo")).toBe(true);
    expect(isContentFilterActive(["photo"], "text")).toBe(false);
  });

  it("adds and removes types in a custom selection", () => {
    const withText = toggleContentFilter(["photo"], "text");
    expect(withText).toEqual(["photo", "text"]);
    expect(toggleContentFilter(withText, "photo")).toEqual(["text"]);
  });

  it("allows an empty selection", () => {
    expect(toggleContentFilter(["poll"], "poll")).toEqual([]);
    expect(contentFilterOptions.every((type) => !isContentFilterActive([], type))).toBe(true);
  });

  it("matches only the selected types for a custom selection", () => {
    expect(matchesContentFilter(["text", "poll"], "text")).toBe(true);
    expect(matchesContentFilter(["text", "poll"], "photo")).toBe(false);
  });
});
