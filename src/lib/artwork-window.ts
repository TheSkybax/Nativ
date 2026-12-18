// The artwork canvases are a window on the page rather than a copy of it, so
// the browser scrolls them natively and the artwork itself has no end: the
// window keeps sliding down the page as the page grows.
const WINDOW_SCREENS = 3;
// The window is moved while the viewport is still a long way from its edge,
// so even a fast scroll cannot reach a part of the page the window does not
// cover before it has followed along.
const WINDOW_SLIDE = 0.75;
// The bitmap is kept near this many pixels per canvas, so a very large
// display cannot allocate an enormous canvas: the paint ratio is lowered for
// it, down to the point where the roots would stop being legible.
const MAX_WINDOW_PIXELS = 16_000_000;
const MIN_RATIO = 0.75;

export const WORLD_RATIO_LIMIT = 1.5;

export type ArtworkWindow = {
  top: number;
  height: number;
  moved: boolean;
};

export type Surface = {
  key: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type GripEdge = "top" | "right" | "bottom" | "left";

export type SurfaceChanges = {
  added: Surface[];
  shifted: Surface[];
};

/**
 * What changed between two collections of panels.
 *
 * A panel whose key is new has arrived, so its little roots have to be
 * planted. A panel whose key is known but whose box moved or reflowed has
 * shifted: its little roots belong on its new edges, where the roots now
 * cross it, rather than beside it. An unchanged panel is in neither list.
 * Boxes are compared to the pixel, so a subpixel font change is not a
 * shift.
 */
/**
 * The seed for the little roots at a crossing, from the panel they clutch,
 * the edge they sit on and the slot of the crossing along that edge.
 *
 * The same crossing always seeds the same cluster, so the little roots
 * keep a stable shape across layout changes instead of changing with the
 * page position.
 */
export function gripSeed(key: string, edge: string, slot: number) {
  let hash = 2166136261;

  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0) * 7919 + edge.length * 104729 + slot * 1299709;
}

/**
 * The seed for the whole network, from the previous seed and whether the
 * page is fresh.
 *
 * A fresh load or a page change takes a new random seed, so the roots never
 * trace the same route twice; a resize keeps the seed, so the same artwork
 * is drawn again at the new size. The random number is passed in so the
 * choice can be tested without painting a page.
 */
export function chooseNetworkSeed(
  previous: number,
  fresh: boolean,
  random: () => number
) {
  return fresh ? Math.floor(random() * 0x100000000) : previous;
}

/**
 * How far a panel moved as a whole between two measurements: its own box
 * shift, in page pixels. A panel that changed shape, even if it also moved,
 * did not merely move, so its little roots belong on the crossings along
 * its new edges rather than carried across its old ones.
 */
export function shiftDelta(previous: Surface, next: Surface) {
  const dx = next.left - previous.left;
  const dy = next.top - previous.top;
  const movedLeft = Math.round(next.left) - Math.round(previous.left);
  const movedTop = Math.round(next.top) - Math.round(previous.top);
  const movedRight = Math.round(next.right) - Math.round(previous.right);
  const movedBottom = Math.round(next.bottom) - Math.round(previous.bottom);

  // A pure move shifts all four edges by the same rounded amount. If any
  // edge moved differently, the panel also changed size.
  if (movedLeft !== movedRight || movedTop !== movedBottom) {
    return { dx: 0, dy: 0 };
  }

  return { dx, dy };
}

/**
 * How far a grip on `edge` moves when its panel's live border leaves the
 * stored layout box. A grip follows the edge it clutches and keeps its own
 * size, so a swelling or collapsing panel never stretches or shrinks it.
 * A pure move carries every grip along; when the panel changes shape, each
 * grip moves only with its own edge.
 */
export function edgeFollowDelta(
  edge: GripEdge,
  stored: Surface,
  live: Surface
): { dx: number; dy: number } {
  const left = live.left - stored.left;
  const right = live.right - stored.right;
  const top = live.top - stored.top;
  const bottom = live.bottom - stored.bottom;
  // Grips on the other edges stay put along their edge when the panel
  // scales or grows from one side. Only a true translation along that axis
  // (both opposite edges moving together) carries them along it.
  const carryX = Math.abs(left - right) < 0.5 ? left : 0;
  const carryY = Math.abs(top - bottom) < 0.5 ? top : 0;

  switch (edge) {
    case "top":
      return { dx: carryX, dy: top };
    case "bottom":
      return { dx: carryX, dy: bottom };
    case "left":
      return { dx: left, dy: carryY };
    case "right":
      return { dx: right, dy: carryY };
  }
}

/**
 * Whether a grip on `edge` is affected by a panel resize. A grip stays put
 * when its edge did not move and its crossing still lies on the new edge;
 * otherwise it has to be planted again on the new border.
 */
export function gripAffectedByResize(
  edge: GripEdge,
  anchor: { x: number; y: number },
  previous: Surface,
  next: Surface,
  span?: { min: number; max: number }
): boolean {
  const horizontal = edge === "top" || edge === "bottom";
  const anchorAlong = horizontal ? anchor.x : anchor.y;
  const min = span ? Math.min(span.min, anchorAlong) : anchorAlong;
  const max = span ? Math.max(span.max, anchorAlong) : anchorAlong;
  const previousStart = horizontal ? previous.left : previous.top;
  const previousEnd = horizontal ? previous.right : previous.bottom;
  const nextStart = horizontal ? next.left : next.top;
  const nextEnd = horizontal ? next.right : next.bottom;
  const anchorOutside =
    anchorAlong < nextStart - 0.5 || anchorAlong > nextEnd + 0.5;
  // A curl that was inside the old edge but hangs past a shortened corner
  // is affected too; a curl that already hung out before the resize is not
  // replanted just because the edge changed elsewhere.
  const spanOverhang =
    min >= previousStart - 0.5 &&
    max <= previousEnd + 0.5 &&
    (min < nextStart - 0.5 || max > nextEnd + 0.5);

  switch (edge) {
    case "top":
      return (
        Math.round(previous.top) !== Math.round(next.top) ||
        anchorOutside ||
        spanOverhang
      );
    case "bottom":
      return (
        Math.round(previous.bottom) !== Math.round(next.bottom) ||
        anchorOutside ||
        spanOverhang
      );
    case "left":
      return (
        Math.round(previous.left) !== Math.round(next.left) ||
        anchorOutside ||
        spanOverhang
      );
    case "right":
      return (
        Math.round(previous.right) !== Math.round(next.right) ||
        anchorOutside ||
        spanOverhang
      );
  }
}

export function surfaceChanges(
  previous: Surface[],
  next: Surface[]
): SurfaceChanges {
  const before = new Map(previous.map((surface) => [surface.key, surface]));
  const added = next.filter((surface) => !before.has(surface.key));
  const shifted = next.filter((surface) => {
    const old = before.get(surface.key);

    return (
      old !== undefined &&
      (Math.round(old.top) !== Math.round(surface.top) ||
        Math.round(old.left) !== Math.round(surface.left) ||
        Math.round(old.bottom) !== Math.round(surface.bottom) ||
        Math.round(old.right) !== Math.round(surface.right))
    );
  });

  return { added, shifted };
}

/**
 * The tallest window that still stays within the bitmap budget at the
 * lowest paint ratio the artwork is still legible at.
 */
export function windowHeightBudget(width: number) {
  return Math.floor(
    MAX_WINDOW_PIXELS / (Math.max(1, width) * MIN_RATIO * MIN_RATIO)
  );
}

/**
 * The pixel ratio the canvases are painted at: the display's own ratio,
 * lowered on a very large display so the bitmap stays near its budget. It
 * never goes below the legibility floor, so the roots stay readable even
 * where that floor is past the budget.
 */
export function artworkRatio(width: number, height: number, dpr: number) {
  const fit = Math.sqrt(
    MAX_WINDOW_PIXELS / Math.max(1, width * Math.max(1, height))
  );

  return Math.min(dpr, WORLD_RATIO_LIMIT, Math.max(MIN_RATIO, fit));
}

export type GrowthPoint = { x: number; y: number };

/**
 * How much of a root has been revealed when the growth reaches `depth`:
 * the root's own length up to the last point at or above that depth.
 *
 * Every root only ever heads downward, so its points are ordered by y.
 * The depth is not the length: a root that sweeps across the page as it
 * descends runs much longer than the page is deep, so measuring the
 * growth along the root would leave the tip only a fraction of the way
 * down the page.
 */
export function revealedLength(
  points: GrowthPoint[],
  lengths: number[],
  depth: number
) {
  let low = 0;
  let high = points.length - 1;

  if (high < 0 || points[0].y > depth) {
    return 0;
  }

  while (low < high) {
    const middle = (low + high + 1) >> 1;

    if (points[middle].y <= depth) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }

  return lengths[low] ?? 0;
}

/**
 * The growth tip after `elapsed` seconds on the reader's clock.
 *
 * The root grows from under the logo on one steady clock, at the same speed
 * however the reader scrolls. It only grows into the part of the page the
 * reader can see, so it pauses when it reaches the bottom of the viewport
 * (or the end of the page) and resumes when the reader scrolls on. Because
 * the clock never runs ahead of the viewport, no part of the page is ever
 * grown before it is seen, and the growth never runs on past the page.
 * A scroll faster than the clock (a flick, Home) can therefore leave page
 * below the tip not grown yet: a constant speed cannot also never lag.
 */
export function advanceFront(
  front: number,
  elapsed: number,
  rate: number,
  viewportBottom: number,
  pageBottom: number
) {
  const reach = Math.max(0, Math.min(viewportBottom, pageBottom));

  if (front >= reach) {
    return front;
  }

  return Math.min(reach, front + elapsed * rate);
}

/**
 * Where the artwork window should sit for the current viewport.
 *
 * The window is a few screens tall, is centred on the viewport whenever it
 * can be and only moves when the viewport nears one of its edges, so a page
 * that is merely scrolled is not repainted. It never extends the page: its
 * bottom always stays inside `contentBottom`, and because that bottom grows
 * with the page, the artwork is never cut off at a fixed depth.
 *
 * `budget` caps the window's CSS height for the bitmap's pixel budget, so a
 * very large display cannot allocate an enormous canvas; it is never allowed
 * below the viewport, which must always stay covered.
 */
export function artworkWindow(
  scrollY: number,
  viewport: number,
  contentBottom: number,
  currentTop: number,
  budget = Number.POSITIVE_INFINITY
): ArtworkWindow {
  const screen = Math.max(1, viewport);
  const bottom = Math.max(screen, contentBottom);
  const height = Math.min(
    Math.max(screen, Math.round(screen * WINDOW_SCREENS)),
    Math.max(screen, budget),
    bottom
  );
  const maxTop = Math.max(0, bottom - height);
  const margin = Math.round(screen * WINDOW_SLIDE);
  const scrolled = Math.max(0, scrollY);
  const misplaced =
    currentTop < 0 ||
    currentTop > scrolled - margin ||
    currentTop + height < scrolled + screen + margin;
  const top = misplaced
    ? Math.min(Math.max(scrolled - (height - screen) / 2, 0), maxTop)
    : currentTop;

  return { top, height, moved: top !== currentTop };
}
