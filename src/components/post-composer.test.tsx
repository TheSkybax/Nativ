import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PostComposer } from "./post-composer";

function renderComposer(overrides: Partial<Parameters<typeof PostComposer>[0]> = {}) {
  return renderToStaticMarkup(
    <PostComposer
      idPrefix="composer"
      resetKey="user-1"
      avatar="CM"
      heading="Share something with your network"
      textareaLabel="Create a post"
      placeholder="What is on your mind?"
      submitLabel="Post"
      authorDisplayName="Calvin M."
      viewerVerified
      onSubmit={() => {}}
      {...overrides}
    />
  );
}

describe("PostComposer", () => {
  it("gives the community composer the same tools as the regular composer", () => {
    const regular = renderComposer();
    const community = renderComposer({
      idPrefix: "community-composer",
      heading: "Post in Makers Lab",
      textareaLabel: "Write a post for Makers Lab",
      submitLabel: "Post to community",
      lockedAudience: { label: "Everyone in the community" },
      className: "community-composer"
    });

    for (const markup of [regular, community]) {
      expect(markup).toContain('aria-label="Add emote"');
      expect(markup).toContain('type="file"');
      expect(markup).toContain('accept="image/*"');
      expect(markup).toContain("Add image");
      expect(markup).toContain("Add poll");
      expect(markup).toContain("composer-actions");
    }

    expect(community).toContain("community-composer");
    expect(community).toContain("Post to community");
    expect(community).toContain("Everyone in the community");
    expect(community).toContain('id="community-composer-image-input"');
    expect(community).not.toContain("<select");
    expect(community).toContain("Post in Makers Lab");
  });

  it("keeps the regular audience picker for following posts", () => {
    const regular = renderComposer();

    expect(regular).toContain("<select");
    expect(regular).toContain("Everyone");
    expect(regular).toContain("Followers only");
    expect(regular).toContain("Verified only");
    expect(regular).toContain("Anyone on Nativ can see this post.");
  });

  it("offers Verified AND Following as the fourth audience", () => {
    const regular = renderComposer();
    const optionValues = Array.from(
      regular.matchAll(/<option value="([^"]+)"/g),
      (match) => match[1]
    );

    expect(optionValues).toEqual([
      "everyone",
      "verified-only",
      "followers",
      "verified-followers"
    ]);
    expect(regular).toContain(
      '<option value="verified-followers">Verified AND Following</option>'
    );
  });

  it("locks verified audiences for an unverified account", () => {
    const unverified = renderComposer({ viewerVerified: false });

    expect(unverified).toMatch(/<option value="verified-only"[^>]*disabled/);
    expect(unverified).toMatch(/<option value="verified-followers"[^>]*disabled/);
    expect(unverified).toContain("Verified audiences need a verified account.");
  });
});
