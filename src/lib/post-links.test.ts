import { describe, expect, it } from "vitest";
import { buildPostLink } from "./post-links";

describe("post links", () => {
  it("points at the post page under the app base path", () => {
    expect(buildPostLink("post-3", "https://nativ.test/Nativ/discovery", "/Nativ")).toBe(
      "https://nativ.test/Nativ/post?post=post-3#post-post-3"
    );
  });

  it("works without a base path and drops unrelated page query values", () => {
    expect(
      buildPostLink("repost-post-1-1000", "https://nativ.test/profile?user=user-4", "/")
    ).toBe(
      "https://nativ.test/post?post=repost-post-1-1000#post-repost-post-1-1000"
    );
  });
});
