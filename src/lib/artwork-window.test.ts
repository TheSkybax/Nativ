import { describe, expect, it } from "vitest";
import {
  advanceFront,
  artworkRatio,
  artworkWindow,
  chooseNetworkSeed,
  edgeFollowDelta,
  gripAffectedByResize,
  gripSeed,
  shiftDelta,
  revealedLength,
  surfaceChanges,
  windowHeightBudget,
  type Surface
} from "./artwork-window";

const SCREEN = 900;

describe("artwork window", () => {
  it("covers a page shorter than the window without lengthening it", () => {
    const view = artworkWindow(0, SCREEN, 1200, -1);

    expect(view.top).toBe(0);
    expect(view.height).toBe(1200);
    expect(view.moved).toBe(true);
  });

  it("covers the viewport when the content is shorter than it", () => {
    const view = artworkWindow(0, SCREEN, 400, -1);

    expect(view.top).toBe(0);
    expect(view.height).toBe(SCREEN);
  });

  it("stays put while the viewport is inside the window", () => {
    for (const scrollY of [0, 120, 800.5, SCREEN]) {
      const view = artworkWindow(scrollY, SCREEN, 24000, 0);

      expect(view.top).toBe(0);
      expect(view.moved).toBe(false);
    }
  });

  it("keeps the viewport covered no matter how far down the page it goes", () => {
    const contentBottom = 145000;
    let top = -1;

    for (const scrollY of [0, 2000, 5000, 20000, 95000, 140000, 144100]) {
      const view = artworkWindow(scrollY, SCREEN, contentBottom, top);

      top = view.top;

      expect(view.top).toBeGreaterThanOrEqual(0);
      expect(view.top + view.height).toBeLessThanOrEqual(contentBottom);
      expect(view.top).toBeLessThanOrEqual(scrollY);
      expect(view.top + view.height).toBeGreaterThanOrEqual(scrollY + SCREEN);
    }
  });

  it("keeps a screen of window ahead of the viewport", () => {
    const contentBottom = 40000;
    let top = -1;

    for (const scrollY of [0, 300, 700, 1000, 5000, 20000, 39000]) {
      const view = artworkWindow(scrollY, SCREEN, contentBottom, top);
      const marginAbove = scrollY - view.top;
      const marginBelow = view.top + view.height - (scrollY + SCREEN);
      const pinnedTop = view.top === 0;
      const pinnedBottom =
        view.top + view.height === contentBottom;

      // A fast scroll may not outrun the window's edge by more than the
      // margin it keeps, so no part of the page ever leaves the canvas.
      expect(pinnedTop || marginAbove >= SCREEN * 0.75).toBe(true);
      expect(pinnedBottom || marginBelow >= SCREEN * 0.75).toBe(true);

      top = view.top;
    }
  });

  it("slides back up when the page is scrolled up", () => {
    const down = artworkWindow(60000, SCREEN, 145000, -1);
    const up = artworkWindow(30000, SCREEN, 145000, down.top);

    expect(up.moved).toBe(true);
    expect(up.top).toBeLessThan(down.top);
    expect(up.top + up.height).toBeGreaterThanOrEqual(30000 + SCREEN);
  });

  it("pins the bottom of the page inside the window", () => {
    const contentBottom = 24000;
    const view = artworkWindow(
      contentBottom - SCREEN,
      SCREEN,
      contentBottom,
      10000
    );

    expect(view.top + view.height).toBe(contentBottom);
    expect(view.top).toBeLessThanOrEqual(contentBottom - SCREEN);
  });

  it("keeps the window a few screens tall, but never below the viewport", () => {
    expect(artworkWindow(0, SCREEN, 24000, -1).height).toBe(SCREEN * 3);
    expect(artworkWindow(0, SCREEN, 24000, -1, 600).height).toBe(SCREEN);
    expect(artworkWindow(0, SCREEN, SCREEN, -1).height).toBe(SCREEN);
  });

  it("paints a normal display at its own ratio", () => {
    expect(artworkRatio(1440, 2700, 2)).toBe(1.5);
    expect(artworkRatio(1440, 2700, 1)).toBe(1);
  });

  it("lowers the ratio on a large display so the bitmap stays within budget", () => {
    const desktop = artworkRatio(3840, 6480, 1.5);

    expect(desktop).toBeLessThan(1);
    expect(desktop).toBeGreaterThanOrEqual(0.75);

    const height = artworkWindow(
      0,
      2160,
      20000,
      -1,
      windowHeightBudget(3840)
    ).height;
    const ratio = artworkRatio(3840, height, 1.5);

    expect(3840 * height * ratio * ratio).toBeLessThanOrEqual(16_100_000);
  });

  it("keeps the roots legible even past the bitmap budget", () => {
    expect(artworkRatio(7680, 4320, 2)).toBe(0.75);
  });
});

describe("root growth", () => {
  it("grows from the logo at one steady speed", () => {
    expect(advanceFront(0, 0.3, 190, 900, 2400)).toBeCloseTo(57);
    expect(advanceFront(500, 1, 190, 5000, 5000)).toBeCloseTo(690);
    expect(advanceFront(0, 0, 190, 900, 2400)).toBe(0);
  });

  it("grows at the same speed however the reader scrolls", () => {
    expect(advanceFront(400, 1, 190, 4000, 4000)).toBeCloseTo(
      advanceFront(400, 1, 190, 5600, 5600)
    );
  });

  it("pauses when it reaches the bottom of the viewport", () => {
    expect(advanceFront(890, 1, 190, 900, 2400)).toBe(900);
    expect(advanceFront(900, 10, 190, 900, 2400)).toBe(900);
  });

  it("resumes when the reader scrolls down past the last growth", () => {
    expect(advanceFront(900, 1, 190, 1500, 2400)).toBeCloseTo(1090);
  });

  it("stops at the end of the page", () => {
    expect(advanceFront(890, 1, 190, 900, 895)).toBe(895);
    expect(advanceFront(895, 1, 190, 900, 895)).toBe(895);
  });

  it("never runs backwards", () => {
    expect(advanceFront(1000, 1, 190, 500, 500)).toBe(1000);
  });

  it("reveals a sweeping root by its depth, not by its length", () => {
    // A root that runs 100px across the page for every 60px down: its
    // own length is far longer than the page is deep.
    const points = [
      { x: 0, y: 100 },
      { x: 100, y: 160 },
      { x: 200, y: 220 }
    ];
    const lengths = [0, Math.hypot(100, 60), Math.hypot(200, 120)];

    expect(revealedLength(points, lengths, 50)).toBe(0);
    expect(revealedLength(points, lengths, 100)).toBe(0);
    expect(revealedLength(points, lengths, 160)).toBeCloseTo(Math.hypot(100, 60));
    expect(revealedLength(points, lengths, 220)).toBeCloseTo(
      Math.hypot(200, 120)
    );
    expect(revealedLength(points, lengths, 1000)).toBeCloseTo(
      Math.hypot(200, 120)
    );
  });
});

describe("grip seeds", () => {
  it("seeds a grip by its crossing slot, not by when it is planted", () => {
    const first = gripSeed("panel-1", "top", 0);
    const again = gripSeed("panel-1", "top", 0);
    const nextSlot = gripSeed("panel-1", "top", 1);
    const other = gripSeed("panel-2", "top", 0);

    expect(again).toBe(first);
    expect(nextSlot).not.toBe(first);
    expect(other).not.toBe(first);
  });

  it("seeds a fresh path from the random number, and keeps it on a resize", () => {
    const random = () => 0.5;

    expect(chooseNetworkSeed(17, true, random)).toBe(0x80000000);
    expect(chooseNetworkSeed(17, false, random)).toBe(17);
  });

  it("walks a different path for each fresh load", () => {
    const draws = [0.25, 0.75];
    const random = () => draws.shift() ?? 0;

    const first = chooseNetworkSeed(0, true, random);
    const second = chooseNetworkSeed(first, true, random);

    expect(second).not.toBe(first);
  });

  it("carries a moved panel by its own shift, and a resize as no move", () => {
    const before = { key: "card", top: 100, left: 20, bottom: 300, right: 320 };
    const moved = { key: "card", top: 140, left: 20, bottom: 340, right: 320 };
    const resized = { key: "card", top: 100, left: 20, bottom: 380, right: 320 };
    const movedAndResized = {
      key: "card",
      top: 140,
      left: 20,
      bottom: 380,
      right: 320
    };

    const movedAcross = {
      key: "card",
      top: 115,
      left: 45,
      bottom: 315,
      right: 345
    };
    const widened = { key: "card", top: 100, left: 20, bottom: 300, right: 380 };
    const movedAndWidened = {
      key: "card",
      top: 130,
      left: 30,
      bottom: 330,
      right: 360
    };
    const fractionalMove = {
      key: "card",
      top: 100.6,
      left: 20.4,
      bottom: 300.6,
      right: 320.4
    };

    expect(shiftDelta(before, moved)).toEqual({ dx: 0, dy: 40 });
    expect(shiftDelta(before, movedAcross)).toEqual({ dx: 25, dy: 15 });
    expect(shiftDelta(before, fractionalMove).dx).toBeCloseTo(0.4);
    expect(shiftDelta(before, fractionalMove).dy).toBeCloseTo(0.6);
    expect(shiftDelta(before, resized)).toEqual({ dx: 0, dy: 0 });
    expect(shiftDelta(before, widened)).toEqual({ dx: 0, dy: 0 });
    expect(shiftDelta(before, movedAndResized)).toEqual({ dx: 0, dy: 0 });
    expect(shiftDelta(before, movedAndWidened)).toEqual({ dx: 0, dy: 0 });
  });
});

describe("grip edge following", () => {
  const panel = (
    left: number,
    top: number,
    right: number,
    bottom: number
  ): Surface => ({ key: "panel-1", left, top, right, bottom });
  const before = panel(20, 100, 420, 350);

  it("carries every grip along with a pure move", () => {
    const moved = panel(35, 80, 435, 330);

    for (const edge of ["top", "right", "bottom", "left"] as const) {
      expect(edgeFollowDelta(edge, before, moved)).toEqual({ dx: 15, dy: -20 });
    }
  });

  it("moves each grip with its own edge when a panel grows", () => {
    const taller = panel(20, 100, 420, 500);
    const wider = panel(20, 100, 500, 350);

    expect(edgeFollowDelta("top", before, taller)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("bottom", before, taller)).toEqual({ dx: 0, dy: 150 });
    expect(edgeFollowDelta("left", before, taller)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("right", before, taller)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("left", before, wider)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("right", before, wider)).toEqual({ dx: 80, dy: 0 });
    expect(edgeFollowDelta("top", before, wider)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("bottom", before, wider)).toEqual({ dx: 0, dy: 0 });
  });

  it("moves each grip with its own edge when a panel scales", () => {
    const scaled = panel(16, 97.5, 424, 352.5);

    expect(edgeFollowDelta("top", before, scaled)).toEqual({ dx: 0, dy: -2.5 });
    expect(edgeFollowDelta("bottom", before, scaled)).toEqual({ dx: 0, dy: 2.5 });
    expect(edgeFollowDelta("left", before, scaled)).toEqual({ dx: -4, dy: 0 });
    expect(edgeFollowDelta("right", before, scaled)).toEqual({ dx: 4, dy: 0 });
  });

  it("keeps side grips still when a panel grows from the top", () => {
    const grownUp = panel(20, 40, 420, 350);
    const grownLeft = panel(-40, 100, 420, 350);

    expect(edgeFollowDelta("top", before, grownUp)).toEqual({ dx: 0, dy: -60 });
    expect(edgeFollowDelta("bottom", before, grownUp)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("left", before, grownUp)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("right", before, grownUp)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("left", before, grownLeft)).toEqual({ dx: -60, dy: 0 });
    expect(edgeFollowDelta("top", before, grownLeft)).toEqual({ dx: 0, dy: 0 });
    expect(edgeFollowDelta("bottom", before, grownLeft)).toEqual({ dx: 0, dy: 0 });
  });

  it("carries grips along when a panel moves and resizes together", () => {
    const movedAndWidened = panel(40, 80, 500, 330);

    expect(edgeFollowDelta("top", before, movedAndWidened)).toEqual({
      dx: 0,
      dy: -20
    });
    expect(edgeFollowDelta("bottom", before, movedAndWidened)).toEqual({
      dx: 0,
      dy: -20
    });
    expect(edgeFollowDelta("left", before, movedAndWidened)).toEqual({
      dx: 20,
      dy: -20
    });
    expect(edgeFollowDelta("right", before, movedAndWidened)).toEqual({
      dx: 80,
      dy: -20
    });
  });
});

describe("grip resize effects", () => {
  const panel = (
    left: number,
    top: number,
    right: number,
    bottom: number
  ): Surface => ({ key: "panel-1", left, top, right, bottom });
  const before = panel(20, 100, 420, 350);

  it("keeps grips on unchanged edges when a panel grows", () => {
    const taller = panel(20, 100, 420, 500);
    const wider = panel(20, 100, 500, 350);

    expect(
      gripAffectedByResize("top", { x: 100, y: 100 }, before, taller)
    ).toBe(false);
    expect(
      gripAffectedByResize("left", { x: 20, y: 200 }, before, taller)
    ).toBe(false);
    expect(
      gripAffectedByResize("right", { x: 420, y: 200 }, before, taller)
    ).toBe(false);
    expect(
      gripAffectedByResize("bottom", { x: 100, y: 350 }, before, taller)
    ).toBe(true);
    expect(
      gripAffectedByResize("top", { x: 100, y: 100 }, before, wider)
    ).toBe(false);
    expect(
      gripAffectedByResize("bottom", { x: 100, y: 350 }, before, wider)
    ).toBe(false);
    expect(
      gripAffectedByResize("left", { x: 20, y: 200 }, before, wider)
    ).toBe(false);
    expect(
      gripAffectedByResize("right", { x: 420, y: 200 }, before, wider)
    ).toBe(true);
  });

  it("replants grips whose edge moved or whose crossing left the edge", () => {
    const shorter = panel(20, 100, 420, 250);
    const narrower = panel(80, 100, 420, 350);
    const movedDown = panel(20, 140, 420, 390);

    expect(
      gripAffectedByResize("bottom", { x: 100, y: 350 }, before, shorter)
    ).toBe(true);
    expect(
      gripAffectedByResize("left", { x: 20, y: 300 }, before, shorter)
    ).toBe(true);
    expect(
      gripAffectedByResize("left", { x: 20, y: 150 }, before, shorter)
    ).toBe(false);
    expect(
      gripAffectedByResize("top", { x: 40, y: 100 }, before, narrower)
    ).toBe(true);
    expect(
      gripAffectedByResize("top", { x: 200, y: 100 }, before, narrower)
    ).toBe(false);
    expect(
      gripAffectedByResize("top", { x: 100, y: 100 }, before, movedDown)
    ).toBe(true);
    expect(
      gripAffectedByResize("left", { x: 20, y: 200 }, before, movedDown)
    ).toBe(false);
  });

  it("replants a grip whose curls hang past a shortened corner", () => {
    const narrower = panel(80, 100, 420, 350);

    expect(
      gripAffectedByResize("top", { x: 85, y: 100 }, before, narrower, {
        min: 70,
        max: 95
      })
    ).toBe(true);
    expect(
      gripAffectedByResize("top", { x: 100, y: 100 }, before, narrower, {
        min: 90,
        max: 115
      })
    ).toBe(false);
  });
});

describe("surface changes", () => {
  const panel = (
    key: string,
    left: number,
    top: number,
    right: number,
    bottom: number
  ): Surface => ({ key, left, top, right, bottom });

  it("marks a new panel as added", () => {
    const changes = surfaceChanges([], [panel("panel-1", 0, 0, 400, 200)]);

    expect(changes.added.map((surface) => surface.key)).toEqual(["panel-1"]);
    expect(changes.shifted).toEqual([]);
  });

  it("carries an unchanged panel", () => {
    const before = [panel("panel-1", 0, 0, 400, 200)];
    const changes = surfaceChanges(before, [panel("panel-1", 0, 0, 400, 200)]);

    expect(changes.added).toEqual([]);
    expect(changes.shifted).toEqual([]);
  });

  it("shifts a reflowed or moved panel instead of adding it", () => {
    const before = [panel("panel-1", 0, 0, 400, 200)];
    const reflowed = surfaceChanges(before, [panel("panel-1", 0, 0, 400, 240)]);
    const moved = surfaceChanges(before, [panel("panel-1", 120, 40, 520, 240)]);
    const subpixel = surfaceChanges(before, [
      panel("panel-1", 0.2, 0, 400, 200)
    ]);

    expect(reflowed.added).toEqual([]);
    expect(reflowed.shifted.map((surface) => surface.key)).toEqual([
      "panel-1"
    ]);
    expect(moved.added).toEqual([]);
    expect(moved.shifted.map((surface) => surface.key)).toEqual(["panel-1"]);
    expect(subpixel.shifted).toEqual([]);
  });
});
