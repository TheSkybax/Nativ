import { describe, expect, it } from "vitest";
import { getCommunityHref } from "./communities";

describe("community links", () => {
  it("keeps pretty URLs for the seeded demo spaces", () => {
    expect(getCommunityHref("calm-communities")).toBe("/communities/calm-communities");
  });

  it("uses the client route for communities made in the browser", () => {
    expect(getCommunityHref("night-sky-photos")).toBe(
      "/communities/view?slug=night-sky-photos"
    );
  });
});
