import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BadgeIcon } from "./badge-icon";
import { badgeCatalog, type BadgeIconName } from "../lib/personalization";

const renderIcon = (icon: BadgeIconName) => {
  const badge = badgeCatalog.find((entry) => entry.icon === icon)!;
  return renderToStaticMarkup(<BadgeIcon icon={icon} category={badge.category} />);
};

const starCount = (icon: BadgeIconName) => (renderIcon(icon).match(/badge-icon-star/g) ?? []).length;
const shineRayCount = (icon: BadgeIconName) => (renderIcon(icon).match(/badge-icon-shine/g) ?? []).length;

describe("profile badge icons", () => {
  it("renders a distinct inline SVG for every catalog badge", () => {
    const icons = badgeCatalog.map((badge) =>
      BadgeIcon({ icon: badge.icon, category: badge.category })
    );
    const markups = badgeCatalog.map((badge) => renderIcon(badge.icon));

    expect(icons).toHaveLength(badgeCatalog.length);
    expect(icons.every((svg) => svg.type === "svg")).toBe(true);
    expect(icons.every((svg) => svg.props.className.includes("badge-icon--"))).toBe(true);
    expect(new Set(markups).size).toBe(badgeCatalog.length);
  });

  it("uses stars and shine lines instead of numbers on tier badges", () => {
    for (const badge of badgeCatalog) {
      const markup = renderToStaticMarkup(<BadgeIcon icon={badge.icon} category={badge.category} />);
      expect(markup, badge.slug).not.toMatch(/<text/);
      expect(markup, badge.slug).not.toContain("badge-icon-number");
    }

    for (const tiers of [
      ["calendar-one", "calendar-five", "calendar-ten"],
      ["post-stack-100", "post-stack-1k", "post-stack-10k", "post-stack-50k"],
      ["support-month", "support-year", "support-three-year"],
      ["community-contributor", "community-pillar", "community-cornerstone"]
    ] as const) {
      tiers.forEach((icon, index) => {
        expect(starCount(icon), icon).toBe(index + 1);
      });
    }

    expect(shineRayCount("calendar-ten")).toBe(3);
    expect(shineRayCount("post-stack-10k")).toBe(3);
    expect(shineRayCount("post-stack-50k")).toBe(5);
    expect(shineRayCount("support-three-year")).toBe(3);
    expect(shineRayCount("community-cornerstone")).toBe(2);
    expect(shineRayCount("camera-legend")).toBe(4);
    expect(shineRayCount("camera-veteran")).toBe(0);
  });
});
