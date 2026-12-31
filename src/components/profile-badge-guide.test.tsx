import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProfileBadgeGuide, ProfileBadgeUnlockList } from "./profile-badge-guide";
import { getProfileBadgeProgress } from "../lib/personalization";

const lockedEntries = getProfileBadgeProgress({
  createdAt: "2026-02-01T00:00:00Z",
  now: new Date("2026-03-01T00:00:00Z"),
  postCount: 3,
  commentCount: 0,
  communityDiscussionCount: 0,
  promptResponseCount: 0
}).filter((entry) => !entry.earned);

const founderEntries = lockedEntries.map((entry) => ({
  ...entry,
  earned: true,
  current: null,
  target: null,
  unit: null
}));

describe("profile badge guide", () => {
  it("shows a closed toggle with the rule count", () => {
    const html = renderToStaticMarkup(<ProfileBadgeGuide entries={founderEntries} />);

    expect(html).toContain(`Badge rules (${founderEntries.length})`);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="profile-badge-unlock-guide"');
    expect(html).not.toContain('class="badge-unlock-guide"');
  });

  it("renders nothing when there are no rule entries", () => {
    expect(renderToStaticMarkup(<ProfileBadgeGuide entries={[]} />)).toBe("");
  });

  it("lists each locked badge with its exact rule and progress", () => {
    const html = renderToStaticMarkup(<ProfileBadgeUnlockList entries={lockedEntries} />);

    expect(html).toContain("Membership");
    expect(html).toContain("Posting");
    expect(html).toContain("Founder");
    expect(html).toContain("Join before January 1, 2026");
    expect(html).toContain("Posting Regular");
    expect(html).toContain("Posting Veteran");
    expect(html).toContain("Posting Legend");
    expect(html).toContain("Posting Luminary");
    expect(html).toContain("Publish 100 original posts");
    expect(html).toContain("3 of 100 posts");
    expect(html).toContain("Publish 50,000 original posts");
    expect(html).toContain("3 of 50,000 posts");
    expect(html).toContain("Have an account for 10 full years");
    expect(html).toContain("Keep a subscription for 1,095 days");
    expect(html).toContain("Chosen by Nativ as a founder");
    expect(html).toContain("Join as one of the first 1,000 members");
    expect(html).toContain("Post 1 comment");
    expect(html).toContain("0 of 1 comment");
    expect(html).toContain("badge-unlock-progress");
    expect(html).toContain("Reward: Five-Year Silver name · Golden Hour header · Golden Ochre main panels · Golden Ochre cards and divs");
    expect(html).toContain("Reward: Founder Gold name (shine) · Founder Gold header");
    expect(html).toContain("Reward: Decade Silver name (shine)");
    expect(html).toContain("Reward: Solar Coral name (shine)");
    expect(html).toContain("Reward: Luminary Violet name (shine)");
    expect(html).toContain("Reward: Cornerstone Jade name (shine)");
    expect(html).toContain("Reward: Luminary Azure name (shine)");
  });

  it("marks unlocked founder entries without normal-rule progress", () => {
    const html = renderToStaticMarkup(<ProfileBadgeUnlockList entries={founderEntries} />);
    const statusMatches = html.match(/badge-unlock-progress">([^<]+)/g) ?? [];

    expect(html).toContain("Unlocked");
    expect(statusMatches).toHaveLength(founderEntries.length);
    expect(statusMatches.every((match) => match.endsWith(">Unlocked"))).toBe(true);
    expect(html).not.toContain("1 of 10 years");
    expect(html).toContain("Reward: Solar Coral name (shine)");
  });

  it("marks locked badges whose rule closed or is not tracked yet", () => {
    const html = renderToStaticMarkup(<ProfileBadgeUnlockList entries={lockedEntries} />);

    expect(html).toContain("The cutoff date has passed.");
    expect(html).toContain("Member rank is not tracked yet.");
    expect(html).toContain("Subscriber order is not tracked yet.");
    expect(html).toContain("Subscription time is not tracked across plans yet.");
    expect(html).toContain("badge-unlock-note");
    expect(html).not.toContain("0 of 30 days");
    expect(html).not.toContain("0 of 365 days");
  });
});
