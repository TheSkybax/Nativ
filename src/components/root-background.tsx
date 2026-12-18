"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  advanceFront,
  artworkRatio,
  artworkWindow,
  chooseNetworkSeed,
  edgeFollowDelta,
  gripAffectedByResize,
  gripSeed,
  revealedLength,
  shiftDelta,
  surfaceChanges,
  windowHeightBudget,
  type ArtworkWindow,
  type Surface
} from "@/lib/artwork-window";

declare global {
  interface Window {
    __nativProbe?: () => unknown;
  }
}

/**
 * Experimental gold root artwork.
 *
 * Three main roots leave the centre of the Nativ logo mark (hidden inside
 * the navigation bar), emerge beneath the bar and then feel their way down
 * the page: each turns back and forth across the window in broad, uneven
 * sweeps,
 * never in a repeating rhythm, and never crosses the window border. Smaller
 * roots leave them at intervals and curl the same way, dividing again and
 * again until they are too thin to split. Wherever a root passes beneath a
 * panel, a little cluster of rootlets lifts out from under that panel's edge
 * and curls over the lip, as if the roots were what pinned the panel to the
 * page.
 *
 * Each root is filled as one smooth ribbon rather than stroked piece by
 * piece: the round caps of neighbouring strokes overlap at every bend and
 * read as bright beads along the root, while one fill cannot double-cover
 * itself.
 *
 * The canvases are a window on the document rather than a copy of it: the
 * browser scrolls them at exactly the page's speed, so they cannot fall
 * behind, while the window itself only slides when the viewport nears its
 * edge. That keeps the bitmap a few screens tall no matter how long the
 * page grows.
 *
 * The network is seeded at random for every fresh load and every page change,
 * so the roots never trace the same path twice; resizing the window draws
 * that same path again at the new size. The spine is generated just ahead
 * of the growth tip rather than up front, so growth runs on one steady
 * clock from the first painted frame:
 * however the reader scrolls, the root grows at the same speed. It only grows
 * into the part of the page the reader can see, so it pauses when it reaches
 * the bottom of the viewport (or the end of the page) and resumes when the
 * reader scrolls on. Because the clock never runs ahead of the viewport, no
 * part of the page is ever grown before it is seen and the growth never runs
 * on past the page. Every page load and every page change starts the roots
 * again from under the logo, on that same clock, and seeds a new path. A
 * scroll faster than the clock (a flick, Home) can leave the page below
 * the tip not grown yet.
 */

type Point = { x: number; y: number };
type Edge = "top" | "right" | "bottom" | "left";

type Root = {
  points: Point[];
  widths: number[];
  shades: number[];
  lengths: number[];
  length: number;
  alpha: number;
  fade: number;
  tested: number;
};

type Grip = Root & {
  grow: number;
  rate: number;
  surface: string;
  edge: Edge;
  top: number;
  bottom: number;
  main: boolean;
  /** Shared by a main grip and its forks, so a cluster is kept or replanted together. */
  cluster: number;
};

type RowSpan = { rows: number; top: number; bottom: number };

/**
 * How much of a canvas actually holds ink, and the first and last rows
 * that do. The console probe uses it to tell a painting gap from a gap in
 * the painted window itself.
 */
function canvasRows(
  canvas: HTMLCanvasElement,
  drawingContext: CanvasRenderingContext2D
): RowSpan {
  const width = canvas.width;
  const height = canvas.height;

  if (width < 1 || height < 1) {
    return { rows: 0, top: 0, bottom: 0 };
  }

  const step = Math.max(1, Math.floor(height / 512));
  const pixels = drawingContext.getImageData(0, 0, width, height).data;
  let rows = 0;
  let first = -1;
  let last = -1;

  for (let y = 0; y < height; y += step) {
    let inked = false;
    const row = y * width * 4;

    for (let x = 0; x < width; x += 8) {
      if (pixels[row + x * 4 + 3] > 0) {
        inked = true;
        break;
      }
    }

    if (inked) {
      rows += 1;
      last = y;
      first = first < 0 ? y : first;
    }
  }

  return { rows, top: first, bottom: last };
}

type GoldPalette = {
  shades: string[];
  crown: string;
};

const ROOT_STEP = 24;
const ROOT_GROWTH_RATE = 190; // px of root revealed per second
// How far past the bottom of the viewport the front goes before it pauses:
// the cut end stays below the fold, so the root looks complete even if the
// reader never scrolls on.
const ROOT_OVERSHOOT = 72;
const GRIP_GROWTH_RATE = 96;
const TAPROOT_WIDTH = 9;
const MIN_ROOT_WIDTH = 0.8;
const MIN_DIVIDE_WIDTH = 1.1;
// Every split only trims a root by this factor, so a root keeps dividing
// several more times before it is too thin to split again.
const DIVIDE_CUT = 0.72;
const MAX_DIVIDE_LEVEL = 4;
const MAX_ROOT_ANGLE = 1.45; // roots only ever head downward
const CROWN_RADIUS = 132;
const GOLD_SHADE_COUNT = 4;
// The growth has no end; these caps only bound how many branches and little
// roots the network keeps in memory, far past any page this prototype renders.
const MAX_ROOT_COUNT = 3500;
const MAX_GRIPS = 2000;
const GRIP_MIN_GAP = 18;
const SURFACE_REFRESH_MS = 600;
// How far ahead of the tip the spine is generated, measured in page depth
// like the tip, so the roots are never drawn short of their growth.
const SPINE_AHEAD = 2600;

const SURFACE_SELECTOR = [
  ".panel",
  ".post-card",
  ".empty-state",
  ".profile-banner",
  ".discovery-item",
  ".discovery-card",
  ".community-directory-card",
  ".community-card",
  ".community-post-card",
  ".daily-picture-card",
  ".profile-panel",
  ".community-create-panel",
  ".wide-panel",
  // The community hero and admin strip are boxes the roots cross before
  // the tab panels; their borders get the same little grips.
  ".community-space-hero",
  ".community-admin-banner",
  // The fade-in panel behind a page title is gripped only while it is
  // visible, so light mode and headings without a backdrop stay clean.
  ".root-backdrop-target.has-root-backdrop"
].join(",");

// The fade-in backdrop is the title wrapper's ::before panel, which reaches
// this far past the wrapper on every side when its computed inset is not
// available.
const ROOT_BACKDROP_INSET = 8;
// A title backdrop is narrower than a normal panel on desktop, so it gets a
// smaller minimum width while keeping the same height check.
const TITLE_BACKDROP_MIN_WIDTH = 96;

// The direction out of a panel at each edge, used to start a grip just
// outside the panel before it curls over the lip.
const EDGE_FRAMES: Record<Edge, { out: Point }> = {
  top: { out: { x: 0, y: -1 } },
  bottom: { out: { x: 0, y: 1 } },
  left: { out: { x: -1, y: 0 } },
  right: { out: { x: 1, y: 0 } }
};

const GOLD_PALETTES: Record<"dark" | "light", GoldPalette> = {
  // The same bright gold as the ring and the little roots in the Nativ
  // logo mark, so the artwork reads as one metal with the brand.
  dark: {
    shades: ["#eac455", "#f4cd66", "#ddb643", "#f9da85"],
    crown: "244, 205, 102"
  },
  light: {
    shades: ["#c9a227", "#d8b43c", "#b78e1d", "#e3c860"],
    crown: "203, 166, 45"
  }
};

function createRandom(seed: number) {
  let state = seed >>> 0;

  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function shadeSequence(random: () => number, count: number) {
  const base = Math.floor(random() * GOLD_SHADE_COUNT);
  const shades = [base];

  for (let index = 1; index < count; index += 1) {
    shades.push(
      (base + (index % 2) + (index % 7 === 3 ? 1 : 0)) % GOLD_SHADE_COUNT
    );
  }

  return shades;
}

/** How many main roots leave the logo. */
const MAIN_ROOT_COUNT = 3;

/** The branch spacing of one network, two smaller roots for each one. */
const BRANCH_SPACING_SCALE = MAIN_ROOT_COUNT / 2;

/** How far apart two main roots' first curves must aim, in radians. */
const FIRST_CURVE_GAP = 0.32;

/** How long the roots are held apart while they leave the logo, in px. */
const FIRST_CURVE_LENGTH = 240;

/** A root's own wandering state. */
type Walker = {
  x: number;
  y: number;
  heading: number;
  targetX: number;
  targetY: number;
  radius: number;
  drift: number;
};

/** A main root and the walker that grows it. */
type Trunk = {
  walker: Walker;
  spine: Root;
  nextSpawn: number;
};

/** The direction a root wants to take at its current point. */
function desiredHeading(walker: Walker, wall: number) {
  return clamp(
    Math.atan2(walker.targetX - walker.x, walker.targetY - walker.y) + wall,
    -MAX_ROOT_ANGLE,
    MAX_ROOT_ANGLE
  );
}

/** One step of a root's turn, shared by the growth and the seed check. */
function turnHeading(
  heading: number,
  desired: number,
  drift: number,
  maxTurn: number
) {
  return clamp(
    heading + clamp(desired + drift - heading, -maxTurn, maxTurn),
    -MAX_ROOT_ANGLE,
    MAX_ROOT_ANGLE
  );
}

function createRoot(
  points: Point[],
  widths: number[],
  shades: number[],
  alpha: number,
  fade: number
): Root {
  const lengths = [0];

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    lengths.push(
      lengths[index - 1] +
        Math.hypot(current.x - previous.x, current.y - previous.y)
    );
  }

  return {
    points,
    widths,
    shades,
    lengths,
    length: lengths[lengths.length - 1],
    alpha,
    fade,
    tested: 0
  };
}

function headingAt(points: Point[], index: number) {
  const previous = points[Math.max(0, index - 2)];
  const next = points[Math.min(points.length - 1, index + 2)];

  return Math.atan2(next.x - previous.x, next.y - previous.y);
}

/**
 * The outward normal at a vertex: the average of the two segments either side
 * of it, so a ribbon turns smoothly through a bend instead of kinking.
 */
function normalAt(points: Point[], index: number) {
  const previous = points[Math.max(0, index - 1)];
  const next = points[Math.min(points.length - 1, index + 1)];
  const dx = next.x - previous.x;
  const dy = next.y - previous.y;
  const length = Math.hypot(dx, dy) || 1;

  return { x: dy / length, y: -dx / length };
}

/**
 * The downward-facing normal of a root's tangent, so branches always hang
 * below the root they leave.
 */
function downwardNormal(tangent: number) {
  let normal = tangent + Math.PI / 2;

  while (normal > Math.PI / 2) {
    normal -= Math.PI;
  }

  while (normal < -Math.PI / 2) {
    normal += Math.PI;
  }

  return normal;
}

function findIndex(lengths: number[], distance: number) {
  let low = 0;
  let high = lengths.length - 1;

  while (low < high) {
    const middle = (low + high) >> 1;

    if (lengths[middle] < distance) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return Math.max(1, Math.min(lengths.length - 2, low));
}

function traceRoot(
  random: () => number,
  start: Point,
  heading: number,
  length: number,
  startWidth: number,
  endWidth: number
): { points: Point[]; widths: number[]; shades: number[] } {
  const steps = Math.max(3, Math.round(length / ROOT_STEP));
  const stepLength = length / steps;
  const points: Point[] = [{ ...start }];
  const widths: number[] = [startWidth];
  const shades = shadeSequence(random, steps + 1);
  let x = start.x;
  let y = start.y;
  let angle = clamp(heading, -MAX_ROOT_ANGLE, MAX_ROOT_ANGLE);
  // A new root bends back toward straight down right away, then keeps
  // curling on its own: it bends one way for a while, slowly unwinds and
  // bends the other way, so it never runs straight.
  let curl =
    (angle >= 0 ? -1 : 1) * (0.14 + random() * 0.18) +
    (random() - 0.5) * 0.12;

  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;

    curl += (random() - 0.5) * 0.18;
    curl = clamp(curl, -0.34, 0.34);
    angle += curl;

    // Roots only ever head downward: at the rim of the downward cone the
    // curl is turned back, as though the root had met something solid.
    if (angle > MAX_ROOT_ANGLE) {
      angle = MAX_ROOT_ANGLE;
      curl = -Math.abs(curl) * 0.85;
    } else if (angle < -MAX_ROOT_ANGLE) {
      angle = -MAX_ROOT_ANGLE;
      curl = Math.abs(curl) * 0.85;
    }

    x += Math.sin(angle) * stepLength;
    y += Math.cos(angle) * stepLength;

    points.push({ x, y });
    widths.push(startWidth + (endWidth - startWidth) * progress);
  }

  return { points, widths, shades };
}

/**
 * Where two segments cross, if they are not collinear.
 */
function crossingTime(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
) {
  const abx = bx - ax;
  const aby = by - ay;
  const cdx = dx - cx;
  const cdy = dy - cy;
  const denominator = abx * cdy - aby * cdx;

  if (Math.abs(denominator) < 1e-6) {
    return null;
  }

  const acx = cx - ax;
  const acy = cy - ay;
  const t = (acx * cdy - acy * cdx) / denominator;
  const u = (acx * aby - acy * abx) / denominator;

  if (t < 0 || t > 1 || u < 0 || u > 1) {
    return null;
  }

  return t;
}

// A panel keeps its identity when it reflows, so a panel that only wraps
// a line differently does not lose its little roots and grow them again.
const surfaceIdentities = new WeakMap<Element, string>();
let nextSurfaceIdentity = 0;

// The live element for each panel key, so the little roots can follow a
// panel's current visual border while a hover swell moves it.
const surfaceElements = new Map<string, HTMLElement>();

function parseOriginLength(value: string | undefined, size: number) {
  if (!value) {
    return size / 2;
  }

  const number = Number.parseFloat(value);

  if (!Number.isFinite(number)) {
    return size / 2;
  }

  return value.endsWith("%") ? (number / 100) * size : number;
}

/**
 * A panel's box in the viewport, without any visual transform on it. A
 * hover swell moves and scales the border visually but does not move the
 * box in the page's layout: turning the transformed box back into the
 * layout box keeps the roots' panel tracking still while the panel
 * swells, so the little roots are carried by the swell itself instead of
 * being mistaken for a panel that moved or changed shape.
 */
function measureSurface(element: HTMLElement) {
  const box = measureElementBox(element);

  if (!element.classList.contains("root-backdrop-target")) {
    return box;
  }

  // Grip the visible fade-in panel, not the title wrapper inside it. The
  // pseudo-element's computed inset keeps the border in step with the CSS.
  const backdrop = window.getComputedStyle(element, "::before");
  const top = Number.parseFloat(backdrop.top);
  const right = Number.parseFloat(backdrop.right);
  const bottom = Number.parseFloat(backdrop.bottom);
  const left = Number.parseFloat(backdrop.left);
  const insetTop = Number.isFinite(top) ? top : -ROOT_BACKDROP_INSET;
  const insetRight = Number.isFinite(right) ? right : -ROOT_BACKDROP_INSET;
  const insetBottom = Number.isFinite(bottom) ? bottom : -ROOT_BACKDROP_INSET;
  const insetLeft = Number.isFinite(left) ? left : -ROOT_BACKDROP_INSET;

  return {
    left: box.left + insetLeft,
    top: box.top + insetTop,
    width: box.width - insetLeft - insetRight,
    height: box.height - insetTop - insetBottom
  };
}

function measureElementBox(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const plain = {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height
  };

  if (rect.width < 1 || rect.height < 1) {
    return plain;
  }

  const style = window.getComputedStyle(element);
  const transform = style.transform;

  if (!transform || transform === "none") {
    return plain;
  }

  const matrix = /^matrix\(([^)]+)\)$/.exec(transform);

  if (!matrix) {
    return plain;
  }

  const values = matrix[1].split(",");
  const a = Number(values[0]);
  const b = Number(values[1]);
  const c = Number(values[2]);
  const d = Number(values[3]);
  const tx = Number(values[4]);
  const ty = Number(values[5]);

  // Only an axis-aligned scale and slide can be undone from the measured
  // box alone; a rotated or skewed panel keeps its measured box.
  if (
    !Number.isFinite(a) ||
    !Number.isFinite(d) ||
    !Number.isFinite(tx) ||
    !Number.isFinite(ty) ||
    Math.abs(b) > 1e-6 ||
    Math.abs(c) > 1e-6 ||
    a <= 0 ||
    d <= 0
  ) {
    return plain;
  }

  const width = rect.width / a;
  const height = rect.height / d;
  const origin = style.transformOrigin.split(/\s+/);
  const originX = parseOriginLength(origin[0], width);
  const originY = parseOriginLength(origin[1], height);

  return {
    left: rect.left + (a - 1) * originX - tx,
    top: rect.top + (d - 1) * originY - ty,
    width,
    height
  };
}

function collectSurfaces(from: number, to: number): Surface[] {
  const boxes: Surface[] = [];

  document.querySelectorAll<HTMLElement>(SURFACE_SELECTOR).forEach((element) => {
    const rect = measureSurface(element);
    const minWidth = element.classList.contains("root-backdrop-target")
      ? TITLE_BACKDROP_MIN_WIDTH
      : 150;

    if (rect.width < minWidth || rect.height < 44) {
      return;
    }

    const left = rect.left + window.scrollX;
    const top = rect.top + window.scrollY;
    let key = surfaceIdentities.get(element);

    if (!key) {
      nextSurfaceIdentity += 1;
      key = `panel-${nextSurfaceIdentity}`;
      surfaceIdentities.set(element, key);
    }

    surfaceElements.set(key, element);

    boxes.push({
      key,
      left,
      top,
      right: left + rect.width,
      bottom: top + rect.height
    });
  });

  // A card nested inside a panel should not be gripped twice, so keep the
  // outer box only.
  boxes.sort(
    (first, second) =>
      (second.right - second.left) * (second.bottom - second.top) -
      (first.right - first.left) * (first.bottom - first.top)
  );

  // Every panel the roots can reach is tested, however long the page is:
  // a smaller card further down must not be left out because larger ones
  // filled a fixed list. Only panels outside the reach are skipped, and the
  // nested check keeps the outer box of a card inside a panel.
  const kept: Surface[] = [];

  for (const box of boxes) {
    if (box.bottom < from || box.top > to) {
      continue;
    }

    const nested = kept.some(
      (outer) =>
        box.left >= outer.left - 3 &&
        box.right <= outer.right + 3 &&
        box.top >= outer.top - 3 &&
        box.bottom <= outer.bottom + 3
    );

    if (!nested) {
      kept.push(box);
    }
  }

  return kept;
}

/**
 * The little roots at a panel's edge. A grip leaves the passing root just
 * outside the lip, curls over it and bends back onto the panel's face, like a
 * rootlet drinking from the edge; forks then split from it along the edge.
 * Every one is a step thinner than the root it belongs to (or the same size
 * when that root is already the thinnest), so the cluster reads as part of
 * that root rather than a separate sprout.
 */
function asGrip(
  root: Root,
  surface: string,
  edge: Edge,
  grow: number,
  main: boolean,
  cluster: number
): Grip {
  let top = root.points[0].y;
  let bottom = root.points[0].y;

  for (const node of root.points) {
    top = Math.min(top, node.y);
    bottom = Math.max(bottom, node.y);
  }

  return {
    ...root,
    grow,
    rate: GRIP_GROWTH_RATE,
    surface,
    edge,
    top,
    bottom,
    main,
    cluster
  };
}

function buildGrip(
  random: () => number,
  point: Point,
  edge: Edge,
  surface: string,
  scale: number,
  sourceWidth: number,
  cluster: number
): Grip {
  const frame = EDGE_FRAMES[edge];
  const inHeading = Math.atan2(-frame.out.x, -frame.out.y);
  const side = random() < 0.5 ? -1 : 1;
  const startWidth = Math.min(
    sourceWidth,
    Math.max(sourceWidth * DIVIDE_CUT, MIN_ROOT_WIDTH)
  );
  // Start tucked just under the lip and keep the curl short, so the tip stays
  // at the panel's edge instead of reaching across its face.
  const lift = (0.6 + random() * 1.2) * clamp(scale, 0.72, 1);
  const radius =
    (4.4 + random() * 2.2 + startWidth * 1.2) * clamp(scale, 0.72, 1.1);
  const bend = Math.PI * (0.4 + random() * 0.24);
  const length = radius * bend;
  const steps = Math.max(8, Math.round(length / 1.3));
  const stepLength = length / steps;
  // The turn is a touch tighter at the lip and opens out at the tip. The
  // falloff is summed over these steps, so the curl turns through exactly
  // bend and the tip comes back up toward the edge.
  let falloffTotal = 0;

  for (let index = 1; index <= steps; index += 1) {
    falloffTotal += 1 - (index / steps) * 0.4;
  }
  const points: Point[] = [
    {
      x: point.x + frame.out.x * lift,
      y: point.y + frame.out.y * lift
    }
  ];
  const widths = [startWidth];
  let x = points[0].x;
  let y = points[0].y;
  let angle = inHeading + side * (random() - 0.5) * 0.3;

  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    const falloff = 1 - progress * 0.4;

    angle += (side * bend * falloff) / falloffTotal;
    x += Math.sin(angle) * stepLength;
    y += Math.cos(angle) * stepLength;

    points.push({ x, y });
    widths.push(Math.max(0.18, startWidth * (1 - progress * 0.9) ** 0.8));
  }

  return asGrip(
    createRoot(
      points,
      widths,
      shadeSequence(random, points.length),
      0.74 + random() * 0.16,
      0.2 + random() * 0.18
    ),
    surface,
    edge,
    0,
    true,
    cluster
  );
}

/**
 * A short rootlet that leaves the side of a grip, curls out along the panel's
 * edge and bends back toward it.
 */
function traceTwig(
  random: () => number,
  start: Point,
  heading: number,
  length: number,
  startWidth: number
) {
  const steps = Math.max(4, Math.round(length / 1.4));
  const stepLength = length / steps;
  const points: Point[] = [{ ...start }];
  const widths: number[] = [startWidth];
  let x = start.x;
  let y = start.y;
  let angle = heading;
  let curl = (random() - 0.5) * 0.9;

  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;

    curl += (random() - 0.5) * 0.14;
    angle += curl / steps;
    x += Math.sin(angle) * stepLength;
    y += Math.cos(angle) * stepLength;

    points.push({ x, y });
    widths.push(Math.max(0.18, startWidth * (1 - progress * 0.85) ** 0.9));
  }

  return { points, widths, shades: shadeSequence(random, points.length) };
}

/**
 * The forks of one grip: two or three rootlets leave its side at different
 * points, and now and then one of those forks again.
 */
function spawnGripTwigs(
  random: () => number,
  parent: Grip,
  depth: number
): Grip[] {
  if (depth > 1) {
    return [];
  }

  const count = depth === 0 ? 2 + Math.round(random()) : random() < 0.4 ? 1 : 0;
  const twigs: Grip[] = [];

  for (let index = 0; index < count; index += 1) {
    const at = 1 + Math.floor(random() * Math.max(1, parent.points.length - 3));
    const point = parent.points[at];
    const normal = normalAt(parent.points, at);
    const side = random() < 0.5 ? -1 : 1;
    const heading =
      headingAt(parent.points, at) + side * (0.6 + random() * 0.7);
    const startWidth = Math.max(
      0.18,
      parent.widths[at] * (0.46 + random() * 0.2)
    );
    const length = Math.max(4, parent.length * (0.3 + random() * 0.24));
    // Start the fork a hair outside the grip's edge, so the two fills cannot
    // overlap and brighten the joint.
    const offset = (parent.widths[at] * 0.5 + startWidth * 0.5 + 0.6) * side;
    const traced = traceTwig(
      random,
      {
        x: point.x + normal.x * offset,
        y: point.y + normal.y * offset
      },
      heading,
      length,
      startWidth
    );
    const twig = asGrip(
      createRoot(
        traced.points,
        traced.widths,
        traced.shades,
        parent.alpha * 0.96,
        0.22
      ),
      parent.surface,
      parent.edge,
      -(1 + random() * 5),
      false,
      parent.cluster
    );

    twigs.push(twig, ...spawnGripTwigs(random, twig, depth + 1));
  }

  return twigs;
}

function lowerBoundByY(points: Point[], y: number) {
  let low = 0;
  let high = points.length - 1;

  while (low < high) {
    const middle = (low + high) >> 1;

    if (points[middle].y < y) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
}

function drawCrown(
  context: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  palette: GoldPalette,
  strength: number
) {
  if (strength <= 0) {
    return;
  }

  const gradient = context.createRadialGradient(
    anchorX,
    anchorY,
    0,
    anchorX,
    anchorY,
    CROWN_RADIUS
  );
  gradient.addColorStop(0, `rgba(${palette.crown}, ${0.16 * strength})`);
  gradient.addColorStop(0.6, `rgba(${palette.crown}, ${0.05 * strength})`);
  gradient.addColorStop(1, `rgba(${palette.crown}, 0)`);

  context.globalAlpha = 1;
  context.fillStyle = gradient;
  context.fillRect(
    anchorX - CROWN_RADIUS,
    anchorY - CROWN_RADIUS,
    CROWN_RADIUS * 2,
    CROWN_RADIUS * 2
  );
}

function samplePath(points: Point[], lengths: number[], distance: number) {
  let index = 1;

  while (index < points.length - 1 && lengths[index] <= distance) {
    index += 1;
  }

  const from = points[index - 1];
  const to = points[index];
  const span = Math.max(0.001, lengths[index] - lengths[index - 1]);
  const portion = Math.min(1, Math.max(0, (distance - lengths[index - 1]) / span));

  return {
    x: from.x + (to.x - from.x) * portion,
    y: from.y + (to.y - from.y) * portion
  };
}

// The ribbon's outline is rebuilt for every visible root on every frame, so
// its buffers are kept and refilled rather than allocated again and again.
// They are shared module state: the painting only ever draws one root at a
// time, so no call can run inside another.
const centreScratch: Point[] = [];
const halvesScratch: number[] = [];
// Reused while painting a grip onto its panel's live visual border, so a
// swelling panel does not make the painting allocate frame after frame.
const mappedPointPool: Point[] = [];
const mappedPointsScratch: Point[] = [];
const mappedWidthsScratch: number[] = [];

/**
 * Carries a little root along with its panel: every point of the curl
 * moves by the panel's own shift, so a panel that is merely moved keeps
 * its little roots instead of losing them and planting them again. A
 * panel that changed shape is not carried: its roots belong on its new
 * edges.
 */
function translateGrip(grip: Grip, dx: number, dy: number) {
  if (dx === 0 && dy === 0) {
    return;
  }

  for (const point of grip.points) {
    point.x += dx;
    point.y += dy;
  }

  grip.top += dy;
  grip.bottom += dy;
}

// The palette's hex colours would be parsed again for every root on every
// frame, so the painting would stutter with the garbage it makes. Each shade
// is worked out once and its fill strings kept.
const solidColours = new Map<string, { solid: string; transparent: string }>();

function solidColour(colour: string) {
  const cached = solidColours.get(colour);

  if (cached) {
    return cached;
  }

  const red = Number.parseInt(colour.slice(1, 3), 16);
  const green = Number.parseInt(colour.slice(3, 5), 16);
  const blue = Number.parseInt(colour.slice(5, 7), 16);
  const entry = {
    solid: `rgba(${red}, ${green}, ${blue}, 1)`,
    transparent: `rgba(${red}, ${green}, ${blue}, 0)`
  };

  solidColours.set(colour, entry);

  return entry;
}

function drawRevealedPath(
  context: CanvasRenderingContext2D,
  points: Point[],
  widths: number[],
  shades: number[],
  lengths: number[],
  reveal: number,
  alpha: number,
  fade: number,
  palette: GoldPalette,
  top: number,
  bottom: number
) {
  if (reveal <= 0.5 || points.length < 2) {
    return;
  }

  // A root that has already grown past the top of the painted window is not
  // painted at all, so only the roots inside the window are rebuilt.
  if (points[points.length - 1].y < top) {
    return;
  }

  // The tip of the grown ribbon, which may fall part way along a segment.
  let tipIndex = 1;

  while (tipIndex < points.length - 1 && lengths[tipIndex] <= reveal) {
    tipIndex += 1;
  }

  const tipFrom = points[tipIndex - 1];
  const tipTo = points[tipIndex];
  const tipSpan = Math.max(0.001, lengths[tipIndex] - lengths[tipIndex - 1]);
  const tipPortion = Math.min(
    1,
    Math.max(0, (reveal - lengths[tipIndex - 1]) / tipSpan)
  );
  let tip: Point = {
    x: tipFrom.x + (tipTo.x - tipFrom.x) * tipPortion,
    y: tipFrom.y + (tipTo.y - tipFrom.y) * tipPortion
  };

  if (tip.y < top) {
    return;
  }

  let tipWidth =
    widths[tipIndex - 1] +
    (widths[tipIndex] - widths[tipIndex - 1]) * tipPortion;
  let rounded = true;

  // The bottom of the painted window is cut with a straight cross-section;
  // that edge is off screen except at the end of the page itself.
  if (tip.y > bottom) {
    let cut = Math.max(1, lowerBoundByY(points, bottom));

    while (cut < points.length - 1 && points[cut].y < bottom) {
      cut += 1;
    }

    const cutFrom = points[cut - 1];
    const cutTo = points[cut];
    const cutSpan = Math.max(0.001, cutTo.y - cutFrom.y);
    const cutPortion = Math.min(
      1,
      Math.max(0, (bottom - cutFrom.y) / cutSpan)
    );

    tip = {
      x: cutFrom.x + (cutTo.x - cutFrom.x) * cutPortion,
      y: bottom
    };
    tipWidth = widths[cut - 1] + (widths[cut] - widths[cut - 1]) * cutPortion;
    rounded = false;
    tipIndex = cut;
  }

  // Roots only ever descend, so the first point inside the window can be found
  // without rebuilding everything that has grown during the session.
  let first = 0;
  let start: Point = points[0];
  let startWidth = widths[0];

  if (top > points[0].y) {
    first = Math.min(points.length - 1, lowerBoundByY(points, top));

    while (first > 1 && points[first - 1].y > top) {
      first -= 1;
    }

    const before = points[first - 1];
    const after = points[first];
    const span = Math.max(0.001, after.y - before.y);
    const portion = Math.min(
      1,
      Math.max(0, (top - before.y) / span)
    );

    start = {
      x: before.x + (after.x - before.x) * portion,
      y: top
    };
    startWidth =
      widths[first - 1] + (widths[first] - widths[first - 1]) * portion;
  }

  // The ribbon's centreline, from where it enters the window to its tip.
  // The same two arrays are cleared and refilled for every root on every
  // frame instead of being allocated again, so the painting does not make
  // the frame stutter with its garbage.
  const centre = centreScratch;
  const halves = halvesScratch;

  centre.length = 0;
  halves.length = 0;
  centre.push(start);
  halves.push(startWidth / 2);

  for (let index = Math.max(1, first); index < tipIndex; index += 1) {
    centre.push(points[index]);
    halves.push(widths[index] / 2);
  }

  centre.push(tip);
  halves.push(tipWidth / 2);

  // One smooth fill for the whole root. Its outline runs along one side of
  // the centreline, around the tip and back along the other side, so no two
  // strokes ever overlap and no bead can form at a bend.
  context.beginPath();

  for (let index = 0; index < centre.length; index += 1) {
    const normal = normalAt(centre, index);

    if (index === 0) {
      context.moveTo(
        centre[index].x + normal.x * halves[index],
        centre[index].y + normal.y * halves[index]
      );
    } else {
      context.lineTo(
        centre[index].x + normal.x * halves[index],
        centre[index].y + normal.y * halves[index]
      );
    }
  }

  if (rounded) {
    const last = centre.length - 1;
    const normal = normalAt(centre, last);
    const direction = { x: -normal.y, y: normal.x };
    const radius = Math.max(0.1, halves[last]);

    for (let step = 1; step <= 6; step += 1) {
      const angle = (step / 6) * Math.PI;

      context.lineTo(
        centre[last].x +
          (normal.x * Math.cos(angle) + direction.x * Math.sin(angle)) *
            radius,
        centre[last].y +
          (normal.y * Math.cos(angle) + direction.y * Math.sin(angle)) *
            radius
      );
    }
  }

  for (let index = centre.length - 1; index >= 0; index -= 1) {
    const normal = normalAt(centre, index);

    context.lineTo(
      centre[index].x - normal.x * halves[index],
      centre[index].y - normal.y * halves[index]
    );
  }

  context.closePath();

  const colour = palette.shades[shades[0] % palette.shades.length];
  const ink = solidColour(colour);
  const fadeLength = 70 + 300 * fade;

  if (rounded && fade > 0.02 && reveal > fadeLength) {
    // The tip fades out along its own last stretch, so it grows in instead of
    // appearing all at once.
    const fadeStart = samplePath(
      points,
      lengths,
      Math.max(0, reveal - fadeLength)
    );
    const gradient = context.createLinearGradient(
      fadeStart.x,
      fadeStart.y,
      tip.x,
      tip.y
    );

    gradient.addColorStop(0, ink.solid);
    gradient.addColorStop(1, ink.transparent);
    context.fillStyle = gradient;
  } else {
    context.fillStyle = colour;
  }

  context.globalAlpha = alpha;
  context.fill();
}

// Paint the new page's root before the browser paints the new page: a
// layout effect runs before the browser paints, so the previous page's
// artwork never shows for a frame over the new page.
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export function RootBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gripsRef = useRef<HTMLCanvasElement | null>(null);
  // Every page has its own panels and its own root: a new page must start
  // the roots again from under the logo instead of standing already grown.
  // The layout effect runs after the new page's panels are committed but
  // before the browser paints it, so the new network is seeded over that
  // page's own panels without a frame of the previous page's root.
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const restartRef = useRef<(() => void) | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (pathRef.current === pathname) {
      return;
    }

    pathRef.current = pathname;
    restartRef.current?.();
  }, [pathname]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gripsCanvas = gripsRef.current;

    if (!canvas || !gripsCanvas) {
      return;
    }

    const context = canvas.getContext("2d");
    const gripsContext = gripsCanvas.getContext("2d");

    if (!context || !gripsContext) {
      return;
    }

    const rootCanvas: HTMLCanvasElement = canvas;
    const gripsLayer: HTMLCanvasElement = gripsCanvas;
    const rootContext: CanvasRenderingContext2D = context;
    const gripContext: CanvasRenderingContext2D = gripsContext;
    const growthPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

    let roots: Root[] = [];
    // Three main roots leave the logo together and grow down the page on
    // the same clock, each on its own semi-random path.
    let trunks: Trunk[] = [];
    let grips: Grip[] = [];
    let nextGripCluster = 0;
    let surfaces: Surface[] = [];
    // Every panel on the page, including ones outside the roots' reach, so
    // a grip still follows its panel wherever it moves.
    let allSurfaces: Surface[] = [];
    // The stored layout box of each panel, so the little roots can be
    // mapped onto the panel's live visual border while it swells.
    const surfaceByKey = new Map<string, Surface>();
    // Panels with a running transform transition; the roots follow their
    // live border every frame until the swell settles.
    const transformingSurfaces = new Set<string>();
    // Panels still showing a visual box away from their stored layout box
    // after the swell settles (a held hover), so later repaints follow the
    // border without measuring every panel on every frame.
    const transformedSurfaces = new Set<string>();
    // Panels whose layout box is changing under a running animation (a
    // collapsing filter panel, for instance). Their stored box is held still
    // while the animation runs, so their little roots follow the live border
    // instead of being replanted on every frame.
    let animatingSurfaces = new Set<string>();
    const liveBoxes = new Map<string, Surface | null>();
    let gripCounts = new Map<string, number>();
    let networkRandom = createRandom(1);
    let networkSeed = 0;
    let anchor: Point = { x: 0, y: 0 };
    let layoutKey = "";
    let networkWidth = 0;
    let networkHeight = 0;
    let fitWidth = 0;
    let fitHeight = 0;
    let scale = 1;
    let rightLimit = 0;
    let leftLimit = 0;
    let growthFront = 0;
    let nextSurfaceRefresh = 0;
    let lastFrame = 0;
    let frame = 0;
    let needsMeasure = true;
    // The canvas is a window on the page: its CSS top and height, so the
    // browser scrolls it natively, and the page's own content, which it must
    // never lengthen.
    let docBottom = 0;
    let windowTop = -1;
    let windowWidth = 0;
    let windowHeight = 0;
    let needsPaint = true;
    // The painting time of a recent frame and the interval between frames,
    // smoothed, so the console probe can tell a smooth growth from a
    // stuttering one on the reader's own machine.
    let drawMs = 0;
    let frameMs = 0;
    // The growth's own time in a frame — the root extension, the crossings
    // and the grips — so a slow algorithm can be told from slow painting.
    let stepMs = 0;

    function createWalker(x: number, y: number): Walker {
      return {
        x,
        y,
        heading: 0,
        targetX: x,
        targetY: y,
        radius: 90,
        drift: 0
      };
    }

    function documentTop(element: HTMLElement) {
      let top = 0;
      let node: HTMLElement | null = element;

      while (node) {
        top += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }

      return top;
    }

    /**
     * The body's own content, not the canvas, decides where the artwork
     * ends: it ignores an absolutely positioned box, so the canvas can never
     * lengthen the document or feed its own bottom back into the next
     * measure.
     */
    function measureWorld() {
      const viewport = Math.max(1, document.documentElement.clientHeight);
      const content =
        document.body.getBoundingClientRect().bottom + window.scrollY;
      const next = Math.max(viewport, content);

      if (next !== docBottom) {
        docBottom = next;
        needsPaint = true;

        if (growthPreference.matches) {
          // No growth clock is running, so the finished artwork has to grow
          // with the page itself.
          completeGrowth();
        }
      }
    }

    /**
     * Without motion the artwork is shown finished: it reaches the end of the
     * page, and grows on whenever the page grows under it.
     */
    function completeGrowth() {
      if (trunks.length === 0) {
        return;
      }

      const reach = docBottom + Math.max(SPINE_AHEAD, networkHeight * 2);
      let passes = 0;

      // One extension stops short of a very long page, so it is repeated
      // until every main root reaches the end, with a bound of its own.
      while (
        trunks.some(
          (trunk) => trunk.spine.points[trunk.spine.points.length - 1].y < reach
        ) &&
        passes < 64
      ) {
        growTrunks(reach);

        passes += 1;
      }

      const depth = reach - anchor.y;

      if (depth > growthFront) {
        growthFront = depth;
        plantGrips();
      }

      for (const grip of grips) {
        grip.grow = grip.length;
      }
    }

    function syncSurfaceBoxes() {
      surfaceByKey.clear();

      for (const surface of surfaces) {
        surfaceByKey.set(surface.key, surface);
      }
    }

    function startNetwork() {
      const logo = document.querySelector<HTMLElement>(".nativ-logo-mark");

      if (!logo) {
        // The logo mark can be missing for a moment while its header
        // re-renders. The roots are kept as they are instead of being
        // cleared and rebuilt from under the logo.
        return;
      }

      const bounds = logo.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;

      // Anchor on the centre of the logo mark: the root passes through the
      // navigation bar and only emerges below it. Snap to an 8px grid so a
      // theme switch cannot nudge the header and rebuild the network.
      const centreX =
        Math.round((bounds.left + window.scrollX + bounds.width / 2) / 8) * 8;
      const centreY =
        Math.round((documentTop(logo) + bounds.height / 2) / 8) * 8;
      const nextKey = [centreX, centreY].join(":");

      // A drift of a few pixels is not a new layout: a scrollbar or a
      // mobile URL bar can nudge the centred logo without the page
      // changing, so the roots keep growing where they are and the network
      // is never rebuilt under the reader.
      const drifted =
        layoutKey !== "" &&
        (Math.abs(centreX - anchor.x) > 32 ||
          Math.abs(centreY - anchor.y) > 32);

      if (nextKey === layoutKey || (layoutKey !== "" && !drifted)) {
        layoutKey = nextKey;
        // Content grew, a scrollbar appeared or a mobile URL bar moved: keep
        // the roots growing and only pick up any new panels. A scrollbar or
        // URL bar must never restart the growth clock.
        const resized =
          Math.abs(viewportWidth - fitWidth) >
            Math.max(220, fitWidth * 0.22) ||
          Math.abs(viewportHeight - fitHeight) >
            Math.max(320, fitHeight * 0.35);

        if (!resized) {
          // The change was small, so the window takes the new size and
          // the path keeps its walls: a slow drift can never add up
          // into a rebuild that no resize asked for.
          fitWidth = viewportWidth;
          fitHeight = viewportHeight;
          networkWidth = viewportWidth;
          networkHeight = viewportHeight;
          measureWorld();
          refreshSurfaces(performance.now(), true);
          return;
        }
      }

      // A fresh load or a page change clears the key, so the network is
      // seeded again; a resize keeps it, so the same path is drawn again.
      const restart = layoutKey === "";

      layoutKey = nextKey;
      fitWidth = viewportWidth;
      fitHeight = viewportHeight;
      anchor = { x: centreX, y: centreY };
      scale = clamp(viewportWidth / 1440, 0.46, 1);

      // The main root may sweep almost to the window edges, never past them.
      leftLimit = 24;
      rightLimit = viewportWidth - 24;

      // Every fresh load and every page change seeds a new path, so the
      // roots never trace the same route twice; a resize of the same page
      // keeps its seed, so the artwork does not change under the reader.
      networkSeed = chooseNetworkSeed(networkSeed, restart, Math.random);
      networkRandom = createRandom(networkSeed);

      // Three main roots leave the logo together: each wanders down the
      // page on its own semi-random path, so the three never run the same
      // route and each finds its own panels.
      trunks = [];

      for (let index = 0; index < MAIN_ROOT_COUNT; index += 1) {
        // Each main root leaves the logo at its own point and its own
        // angle, so the three read as three roots under the logo instead
        // of one thick band.
        const spread = index - (MAIN_ROOT_COUNT - 1) / 2;
        const walker = createWalker(centreX + spread * 18, centreY);

        // The origins separate the three, and each root's own target,
        // radius and drift make it wander like the single root did — no
        // fan is prescribed, so none of them runs a straight line.
        walker.heading = (networkRandom() - 0.5) * 0.2;
        // The drifts start apart too, so the three first curves cannot
        // cancel their aims into one line; `separateTrunks` then keeps
        // their first bends apart as they grow.
        walker.drift =
          (index - (MAIN_ROOT_COUNT - 1) / 2) * 0.22 +
          (networkRandom() - 0.5) * 0.12;
        pickSpineTarget(walker);

        trunks.push({
          walker,
          nextSpawn:
            (150 * scale + networkRandom() * 70) * BRANCH_SPACING_SCALE,
          spine: {
            points: [{ x: walker.x, y: walker.y }],
            widths: [TAPROOT_WIDTH * scale],
            shades: [Math.floor(networkRandom() * GOLD_SHADE_COUNT)],
            lengths: [0],
            length: 0,
            alpha: 1,
            fade: 0.02,
            tested: 0
          }
        });
      }

      roots = trunks.map((trunk) => trunk.spine);
      grips = [];
      nextGripCluster = 0;
      gripCounts = new Map<string, number>();
      allSurfaces = collectSurfaces(0, Number.POSITIVE_INFINITY);
      surfaces = collectSurfaces(
        anchor.y - viewportHeight,
        anchor.y + SPINE_AHEAD + viewportHeight
      );
      syncSurfaceBoxes();
      syncObservedSurfaces();
      growthFront = 0;
      nextSurfaceRefresh = 0;
      // The network was seeded again, so the painted window no longer
      // belongs to it and has to be rebuilt in place.
      needsPaint = true;
      windowTop = -1;
      networkWidth = viewportWidth;
      networkHeight = viewportHeight;
      measureWorld();

      growTrunks(anchor.y + SPINE_AHEAD);

      if (growthPreference.matches) {
        // No motion wanted: show the finished artwork across the whole page,
        // with every grip already clutching its panel.
        completeGrowth();
      }
    }

    /**
     * Aim the main root at a fresh point across the window. It usually picks
     * the far side, so the root sweeps back and forth like one large S, but a
     * random reach, a random drop and a random turning radius keep every
     * sweep different from the one before.
     */
    function pickSpineTarget(walker: Walker) {
      const span = Math.max(1, rightLimit - leftLimit);
      const middle = (leftLimit + rightLimit) / 2;
      // Usually aim across the window, so the root sweeps from one end to
      // the other like one large S; now and then it turns early instead.
      const farSide = walker.x < middle ? 1 : -1;
      const side = networkRandom() < 0.78 ? farSide : -farSide;
      const reach = 0.62 + networkRandom() * 0.38;
      const limb = side > 0 ? rightLimit : leftLimit;
      const inset = clamp(span * 0.025, 10, 34);
      const drop = (240 + networkRandom() * 560) * clamp(scale, 0.72, 1.05);

      walker.radius = clamp(span * (0.07 + networkRandom() * 0.09), 90, 200);
      walker.targetX = clamp(
        middle + (limb - middle) * reach + (networkRandom() - 0.5) * span * 0.08,
        leftLimit + inset,
        rightLimit - inset
      );
      walker.targetY = walker.y + drop;
    }

    /**
     * Grow every main root together, one step each, until each has
     * reached the target: the roots are stepped in lockstep so their
     * first curves can be held apart as they are drawn.
     */
    function growTrunks(target: number) {
      let guard = 0;

      while (
        trunks.some(
          (trunk) =>
            trunk.spine.points[trunk.spine.points.length - 1].y < target
        ) &&
        guard < 900
      ) {
        guard += 1;

        for (const trunk of trunks) {
          if (
            trunk.spine.points[trunk.spine.points.length - 1].y < target
          ) {
            extendTrunk(trunk, target, 1);
          }
        }

        separateTrunks();
      }
    }

    /**
     * Keep the first curves apart: while a root is still near the logo it
     * is held `FIRST_CURVE_GAP` away from its neighbours around their
     * own mean, so no two roots can run nearly the same line through the
     * first bend. The mean still follows each root's own target, and past
     * the first curve the roots wander freely again.
     */
    function separateTrunks() {
      const near = trunks.filter(
        (trunk) => trunk.spine.length <= FIRST_CURVE_LENGTH
      );

      if (near.length < 2) {
        return;
      }

      near.sort((left, right) => left.walker.heading - right.walker.heading);

      const mean =
        near.reduce((sum, trunk) => sum + trunk.walker.heading, 0) /
        near.length;

      near.forEach((trunk, index) => {
        const offset =
          (index - (near.length - 1) / 2) * FIRST_CURVE_GAP * 1.05;

        trunk.walker.heading = clamp(
          mean + offset,
          -MAX_ROOT_ANGLE,
          MAX_ROOT_ANGLE
        );
      });
    }

    function extendTrunk(trunk: Trunk, target: number, maxSteps = 900) {
      const { walker } = trunk;
      const spine = trunk.spine;

      let guard = 0;

      // The target is a depth down the page, so the spine is grown until
      // its own last point reaches that depth, not until its length (which
      // runs longer than the page because the root sweeps across it). One
      // step at a time lets the first curves be held apart as they grow.
      while (
        spine.points[spine.points.length - 1].y < target &&
        guard < maxSteps
      ) {
        guard += 1;

        if (walker.y >= walker.targetY) {
          pickSpineTarget(walker);
        }

        // Near the window border the root is steered back inward, so a sweep
        // curls through the corner instead of pressing on the frame.
        const edgeZone = 100;
        const wall =
          walker.x < leftLimit + edgeZone
            ? (1 - (walker.x - leftLimit) / edgeZone) * 0.85
            : walker.x > rightLimit - edgeZone
              ? -(1 - (rightLimit - walker.x) / edgeZone) * 0.85
              : 0;
        const desired = desiredHeading(walker, wall);

        // The root feels its way down: a slow, wandering deviation makes it
        // curl through a bend instead of running straight at its target.
        walker.drift += (networkRandom() - 0.5) * 0.16;
        walker.drift = clamp(walker.drift * 0.96, -0.42, 0.42);

        walker.heading = turnHeading(
          walker.heading,
          desired,
          walker.drift,
          ROOT_STEP / walker.radius
        );

        const previous = spine.points[spine.points.length - 1];
        walker.x += Math.sin(walker.heading) * ROOT_STEP;
        walker.y += Math.cos(walker.heading) * ROOT_STEP;

        // A root never leaves the window: at the border it turns back in, as
        // though it met the frame of the page.
        if (walker.x < leftLimit) {
          // Bounce back inside with a broad inward turn rather than a hard
          // corner on the border.
          walker.x = leftLimit;
          walker.heading = Math.max(
            walker.heading,
            0.3,
            -walker.heading * 0.6
          );
          walker.drift = 0;
        } else if (walker.x > rightLimit) {
          walker.x = rightLimit;
          walker.heading = Math.min(
            walker.heading,
            -0.3,
            -walker.heading * 0.6
          );
          walker.drift = 0;
        }

        const length =
          spine.length +
          Math.hypot(walker.x - previous.x, walker.y - previous.y);

        spine.points.push({ x: walker.x, y: walker.y });
        spine.lengths.push(length);
        spine.widths.push(
          (TAPROOT_WIDTH -
            (TAPROOT_WIDTH - 4.2) * (1 - Math.exp(-length / 4200))) *
            scale
        );
        spine.shades.push(spine.shades.length % 2);
        spine.length = length;

        if (length >= trunk.nextSpawn) {
          spawnBranch(trunk, spine.points.length - 1);
          // Three trunks share one page, and the spacing is measured for
          // two smaller roots where one used to grow, so the page carries
          // twice the offshoots at a sane density for three trunks.
          trunk.nextSpawn =
            length +
            (170 + networkRandom() * 100) *
              Math.max(0.8, scale) *
              (1 + roots.length / 900) *
              BRANCH_SPACING_SCALE;
        }
      }
    }

    function spawnBranch(trunk: Trunk, index: number) {
      const spine = trunk.spine;

      if (roots.length >= MAX_ROOT_COUNT) {
        return;
      }

      // A branch leaves the main root at a wide angle but soon curls away on
      // its own; some leave closer to straight down.
      const spread = networkRandom() < 0.42 ? 0.72 : 1;
      const point = spine.points[index];
      // Near a window border the branch is turned toward the window, so it
      // sweeps down into the page instead of off the edge.
      const inward =
        point.x < leftLimit + 140
          ? 1 - (point.x - leftLimit) / 140
          : point.x > rightLimit - 140
            ? -(1 - (rightLimit - point.x) / 140)
            : 0;
      const heading = clamp(
        (downwardNormal(headingAt(spine.points, index)) * spread +
          (networkRandom() - 0.5) * 0.6) *
          (1 - Math.abs(inward)) +
          inward * 0.4,
        -MAX_ROOT_ANGLE,
        MAX_ROOT_ANGLE
      );
      const startWidth = Math.max(
        MIN_ROOT_WIDTH,
        spine.widths[index] * DIVIDE_CUT
      );
      const traced = traceRoot(
        networkRandom,
        spine.points[index],
        heading,
        (230 + networkRandom() * 260) * Math.max(0.72, scale),
        startWidth,
        Math.max(MIN_ROOT_WIDTH * 0.7, startWidth * 0.4)
      );
      const branch = createRoot(
        traced.points,
        traced.widths,
        traced.shades,
        0.74,
        0.6
      );

      roots.push(branch);
      divide(branch, 2);
    }

    function divide(parent: Root, level: number) {
      if (level > MAX_DIVIDE_LEVEL || roots.length >= MAX_ROOT_COUNT) {
        return;
      }

      const fractions = [
        0.26 + networkRandom() * 0.2,
        0.58 + networkRandom() * 0.24
      ];

      for (const fraction of fractions) {
        if (roots.length >= MAX_ROOT_COUNT) {
          return;
        }

        const index = findIndex(parent.lengths, parent.length * fraction);
        // Each split only trims the root a little, so it can keep dividing
        // several more times before it becomes too thin to split.
        const childWidth = parent.widths[index] * DIVIDE_CUT;

        // Once a root is this thin it cannot split again.
        if (childWidth < MIN_DIVIDE_WIDTH) {
          continue;
        }

        const heading = clamp(
          downwardNormal(headingAt(parent.points, index)) +
            (networkRandom() - 0.5) * 0.7,
          -MAX_ROOT_ANGLE,
          MAX_ROOT_ANGLE
        );
        const traced = traceRoot(
          networkRandom,
          parent.points[index],
          heading,
          Math.max(30, parent.length * (0.58 + networkRandom() * 0.16)),
          childWidth,
          Math.max(MIN_ROOT_WIDTH * 0.6, childWidth * 0.5)
        );
        const child = createRoot(
          traced.points,
          traced.widths,
          traced.shades,
          Math.max(0.46, 0.64 - (level - 2) * 0.08),
          0.7 + (level - 2) * 0.08
        );

        roots.push(child);
        divide(child, level + 1);
      }
    }

    function plantGrips() {
      for (const root of roots) {
        crossSegments(root, surfaces, Number.POSITIVE_INFINITY);
      }
    }

    function plantGripsAt(
      point: Point,
      edge: Edge,
      surface: Surface,
      sourceWidth: number
    ) {
      if (grips.length >= MAX_GRIPS) {
        return;
      }

      // Every crossing gets its cluster, whichever border it meets: an
      // entry at a panel's top must not be dropped because another
      // border already used up this panel's allowance. Only the page-wide
      // grip cap and the duplicate check below hold a crossing back.

      const duplicate = grips.some((grip) => {
        // Forks start just inside the edge, so only the grips that anchor
        // a cluster can mark a crossing.
        if (!grip.main) {
          return false;
        }

        const gap = Math.hypot(
          grip.points[0].x - point.x,
          grip.points[0].y - point.y
        );

        // The same crossing can be met again when a moved panel is
        // crossed again; that must not grow a second grip on the same
        // panel and edge. Distances across other panels or edges must
        // not hold a genuine entry back.
        return (
          grip.surface === surface.key &&
          grip.edge === edge &&
          gap < GRIP_MIN_GAP
        );
      });

      if (duplicate) {
        return;
      }

      // The cluster is seeded by its panel, its edge and its slot, not by
      // where on the page the panel sits, so the little roots keep a stable
      // shape instead of changing with the layout.
      const slot = gripCounts.get(surface.key) ?? 0;
      const crossingRandom = createRandom(gripSeed(surface.key, edge, slot));
      const clusterId = nextGripCluster;
      nextGripCluster += 1;
      const grip = buildGrip(
        crossingRandom,
        point,
        edge,
        surface.key,
        scale,
        sourceWidth,
        clusterId
      );
      const cluster = [grip, ...spawnGripTwigs(crossingRandom, grip, 0)];

      for (const member of cluster) {
        if (grips.length >= MAX_GRIPS) {
          break;
        }

        grips.push(member);
      }

      gripCounts.set(surface.key, (gripCounts.get(surface.key) ?? 0) + 1);
    }

    function testSegment(
      root: Root,
      index: number,
      targets: Surface[],
      reveal: number
    ) {
      const from = root.points[index];
      const to = root.points[index + 1];
      const sourceWidth = (root.widths[index] + root.widths[index + 1]) / 2;
      const minX = Math.min(from.x, to.x);
      const maxX = Math.max(from.x, to.x);
      const minY = Math.min(from.y, to.y);
      const maxY = Math.max(from.y, to.y);

      for (const surface of targets) {
        if (
          maxX < surface.left - 1 ||
          minX > surface.right + 1 ||
          maxY < surface.top - 1 ||
          minY > surface.bottom + 1
        ) {
          continue;
        }

        const edges: Array<{
          edge: Edge;
          x1: number;
          y1: number;
          x2: number;
          y2: number;
        }> = [
          {
            edge: "top",
            x1: surface.left,
            y1: surface.top,
            x2: surface.right,
            y2: surface.top
          },
          {
            edge: "bottom",
            x1: surface.left,
            y1: surface.bottom,
            x2: surface.right,
            y2: surface.bottom
          },
          {
            edge: "left",
            x1: surface.left,
            y1: surface.top,
            x2: surface.left,
            y2: surface.bottom
          },
          {
            edge: "right",
            x1: surface.right,
            y1: surface.top,
            x2: surface.right,
            y2: surface.bottom
          }
        ];

        for (const crossing of edges) {
          const time = crossingTime(
            from.x,
            from.y,
            to.x,
            to.y,
            crossing.x1,
            crossing.y1,
            crossing.x2,
            crossing.y2
          );

          if (time === null) {
            continue;
          }

          // A crossing can only be planted where the root itself has
          // reached, so a grip never appears ahead of the growth.
          const crossedAt =
            root.lengths[index] +
            time * (root.lengths[index + 1] - root.lengths[index]);

          if (crossedAt > reveal) {
            continue;
          }

          plantGripsAt(
            {
              x: from.x + (to.x - from.x) * time,
              y: from.y + (to.y - from.y) * time
            },
            crossing.edge,
            surface,
            sourceWidth
          );
        }
      }
    }

    /**
     * Cross the grown part of a root with some panels, from `from` (the
     * growth cursor by default) up to `reveal`, so a grip can only be
     * planted where the root itself has reached.
     */
    function crossSegments(
      root: Root,
      targets: Surface[],
      reveal: number,
      from?: number
    ) {
      const start = from ?? root.tested;
      let index = start;

      while (
        index < root.points.length - 1 &&
        root.lengths[index + 1] <= reveal
      ) {
        testSegment(root, index, targets, reveal);
        index += 1;
      }

      // The last, partly grown segment is tested too, but the cursor
      // stays on it until it is fully revealed, so a crossing inside it
      // cannot be skipped between passes.
      if (index < root.points.length - 1 && root.lengths[index] < reveal) {
        testSegment(root, index, targets, reveal);
      }

      if (from === undefined) {
        root.tested = index;
      }
    }

    function advanceGrowth(delta: number) {
      const viewport = document.documentElement.clientHeight;
      const visibleBottom = window.scrollY + viewport;
      const before = growthFront;

      // The front is measured down the page from under the logo, so the
      // depth it may reach is the part of the page the reader can see plus
      // a little more: it pauses just past the bottom of the viewport and
      // resumes on the next scroll, so the cut end is never visible at the
      // fold and a page with an end still stops the front at that end.
      growthFront = advanceFront(
        growthFront,
        delta,
        ROOT_GROWTH_RATE,
        visibleBottom + ROOT_OVERSHOOT - anchor.y,
        docBottom > 0
          ? docBottom - anchor.y
          : visibleBottom + ROOT_OVERSHOOT - anchor.y
      );

      // The reader can scroll faster than the clock. The part of the page
      // they have already scrolled past is shown at once, so the root never
      // ends above the viewport and then grows back in under them; the
      // constant speed still governs the growth below the reader.
      growthFront = Math.max(growthFront, window.scrollY - anchor.y);

      for (const root of roots) {
        crossSegments(
          root,
          surfaces,
          revealedLength(root.points, root.lengths, anchor.y + growthFront)
        );
      }

      // Keep every main root generated just ahead of the tip, so growth can
      // keep running at the same steady pace as the reader scrolls on.
      const ahead =
        anchor.y + growthFront + Math.max(SPINE_AHEAD, networkHeight * 2.4);

      growTrunks(ahead);

      return growthFront > before;
    }

    function advanceGrips(delta: number) {
      let growing = false;

      for (const grip of grips) {
        if (grip.grow < grip.length) {
          grip.grow = Math.min(grip.length, grip.grow + delta * grip.rate);
          growing = true;
        }
      }

      return growing;
    }

    function refreshSurfaces(timestamp: number, force = false) {
      if (!force && timestamp < nextSurfaceRefresh) {
        return;
      }

      nextSurfaceRefresh = timestamp + SURFACE_REFRESH_MS;

      const all = collectSurfaces(0, Number.POSITIVE_INFINITY);
      // The panels the roots can reach, however long the page is: every one
      // they can cross is tested, so a small card further down cannot be
      // left out because larger ones filled a fixed list.
      let next = collectSurfaces(
        anchor.y - document.documentElement.clientHeight,
        anchor.y +
          growthFront +
          Math.max(SPINE_AHEAD, networkHeight * 2.4) +
          document.documentElement.clientHeight
      );
      const previousBy = new Map(
        allSurfaces.map((surface) => [surface.key, surface])
      );
      // A panel whose shape is changing under a running animation keeps its
      // old stored box for the length of the animation, so its grips are
      // not dropped and replanted every frame: the painter maps them onto
      // the live border instead. Once the animation ends, the new box is
      // accepted and the grips settle on the final crossings.
      const animating = new Set<string>();
      const heldBoxes = new Map<string, Surface>();

      for (const surface of all) {
        const before = previousBy.get(surface.key);

        if (!before) {
          continue;
        }

        const changed =
          Math.round(before.left) !== Math.round(surface.left) ||
          Math.round(before.top) !== Math.round(surface.top) ||
          Math.round(before.right) !== Math.round(surface.right) ||
          Math.round(before.bottom) !== Math.round(surface.bottom);

        if (!changed) {
          continue;
        }

        const { dx, dy } = shiftDelta(before, surface);

        if (dx !== 0 || dy !== 0) {
          continue;
        }

        const element = surfaceElements.get(surface.key);

        if (
          element &&
          element.isConnected &&
          hasRunningAnimations(element)
        ) {
          animating.add(surface.key);
          heldBoxes.set(surface.key, before);
        }
      }

      if (heldBoxes.size > 0) {
        for (let index = 0; index < all.length; index += 1) {
          const held = heldBoxes.get(all[index].key);

          if (held) {
            all[index] = held;
          }
        }

        next = next.map((surface) => heldBoxes.get(surface.key) ?? surface);
      }

      animatingSurfaces = animating;

      if (animatingSurfaces.size > 0) {
        needsPaint = true;
      }

      // A panel that was only moved (a scrollbar appeared, the feed was
      // sorted) keeps its identity and its little roots, carried with it by
      // its own shift; a panel that changed shape keeps the grips on edges
      // that did not move and replants only the affected ones. Every panel
      // on the page is compared, not only those inside the roots' reach, so
      // a grip is updated even when its panel is pushed out of reach.
      const { added, shifted } = surfaceChanges(allSurfaces, all);

      allSurfaces = all;
      surfaces = next;
      syncSurfaceBoxes();

      // Grips on panels that are no longer in the document would otherwise
      // stay painted over the page, so they are dropped with their panels:
      // every panel still on the page is told apart from one that left.
      const live = new Set(all.map((surface) => surface.key));

      // A panel that left the document must not keep its element or its
      // running transform tracked, or the artwork would hold the old page
      // in memory and keep repainting for nothing.
      for (const key of surfaceElements.keys()) {
        if (!live.has(key)) {
          surfaceElements.delete(key);
          transformingSurfaces.delete(key);
          transformedSurfaces.delete(key);
          animatingSurfaces.delete(key);
        }
      }

      // A panel that only moved has its little roots carried along with it
      // by its own shift, so they never vanish and grow back. A panel that
      // changed shape keeps the grips on edges that did not move and whose
      // crossings still lie on the new edge; only the affected ones are
      // planted again on the new border.
      const resized = new Map<string, { before: Surface; after: Surface }>();
      const carried = new Map<string, { dx: number; dy: number }>();

      for (const moved of shifted) {
        const before = previousBy.get(moved.key);

        if (!before) {
          continue;
        }

        const { dx, dy } = shiftDelta(before, moved);

        if (dx === 0 && dy === 0) {
          resized.set(moved.key, { before, after: moved });
        } else {
          carried.set(moved.key, { dx, dy });
        }
      }

      if (carried.size > 0) {
        for (const grip of grips) {
          const move = carried.get(grip.surface);

          if (!move) {
            continue;
          }

          translateGrip(grip, move.dx, move.dy);
          // The grip is painted at its new place, so the ink left behind
          // at the old one has to be cleared with the whole window.
          needsPaint = true;
        }
      }

      const affectedClusters = new Set<number>();
      const clusterSpans = new Map<number, { min: number; max: number }>();

      for (const grip of grips) {
        if (!resized.has(grip.surface)) {
          continue;
        }

        const span = clusterSpans.get(grip.cluster) ?? {
          min: Number.POSITIVE_INFINITY,
          max: Number.NEGATIVE_INFINITY
        };
        const horizontal = grip.edge === "top" || grip.edge === "bottom";

        for (const point of grip.points) {
          const value = horizontal ? point.x : point.y;
          span.min = Math.min(span.min, value);
          span.max = Math.max(span.max, value);
        }

        clusterSpans.set(grip.cluster, span);
      }

      for (const grip of grips) {
        if (!grip.main) {
          continue;
        }

        const change = resized.get(grip.surface);

        if (
          change &&
          gripAffectedByResize(
            grip.edge,
            grip.points[0],
            change.before,
            change.after,
            clusterSpans.get(grip.cluster)
          )
        ) {
          affectedClusters.add(grip.cluster);
        }
      }

      const dropped = grips.filter(
        (grip) =>
          !live.has(grip.surface) || affectedClusters.has(grip.cluster)
      );

      if (dropped.length > 0) {
        const stale = new Set(dropped);

        grips = grips.filter((grip) => !stale.has(grip));
        gripCounts = new Map<string, number>();

        for (const grip of grips) {
          if (grip.main) {
            gripCounts.set(
              grip.surface,
              (gripCounts.get(grip.surface) ?? 0) + 1
            );
          }
        }

        // The frame that is already running paints the dropped grips, so
        // this must not schedule a second render loop: the running frame's
        // own tail schedules the next one.
        needsPaint = true;
      }

      if ((added.length === 0 && resized.size === 0) || trunks.length === 0) {
        return;
      }

      // Panels that arrived after the roots had already passed still get
      // gripped, so freshly loaded cards are anchored too, and a panel that
      // changed shape gets grips only on the crossings that are new or
      // affected; kept grips are skipped by the duplicate check.
      const replant = [
        ...added,
        ...shifted.filter((surface) => resized.has(surface.key)),
      ];

      for (const root of roots) {
        const reveal = revealedLength(
          root.points,
          root.lengths,
          anchor.y + growthFront
        );

        if (reveal <= 0) {
          continue;
        }

        crossSegments(root, replant, reveal, 0);
      }

      if (growthPreference.matches) {
        // Without a growth clock the new grips are shown at once.
        for (const grip of grips) {
          grip.grow = grip.length;
        }
      }

      // The new grips have to be painted even while the growth is paused.
      // The frame that planted them paints them, so no second loop is
      // scheduled from inside a frame.
      needsPaint = true;
    }

    /**
     * A new page has its own panels and its own root, so the network is
     * seeded again and the roots regrow from under the logo, exactly as on
     * a fresh load, instead of the previous page's root standing already
     * grown over the new page.
     */
    function restartNetwork() {
      // The logo and the viewport are the same on the new page, so
      // startNetwork would treat the layout as unchanged and only pick up
      // the new panels; clearing the key seeds the network again.
      layoutKey = "";
      startNetwork();
      // Without a running clock (reduced motion) nothing else would paint
      // the new page, so the restart paints the new root itself.
      needsPaint = true;
      schedule();
    }

    restartRef.current = restartNetwork;

    // The artwork can be measured by hand from the browser's console, so a
    // hole in it can be told from a painted window that has merely moved.
    window.__nativProbe = () => ({
      windowTop,
      windowHeight,
      growthFront,
      docBottom,
      trunks: trunks.length,
      roots: roots.length,
      grips: grips.length,
      transforming: transformingSurfaces.size,
      animating: animatingSurfaces.size,
      drawMs,
      frameMs,
      stepMs,
      rootInk: canvasRows(rootCanvas, rootContext),
      gripInk: canvasRows(gripsLayer, gripContext)
    });

    function prepareLayer(
      element: HTMLCanvasElement,
      drawingContext: CanvasRenderingContext2D,
      width: number,
      height: number,
      pixelRatio: number,
      top: number
    ) {
      const canvasWidth = Math.max(1, Math.round(width * pixelRatio));
      const canvasHeight = Math.max(1, Math.round(height * pixelRatio));

      if (element.width !== canvasWidth || element.height !== canvasHeight) {
        element.width = canvasWidth;
        element.height = canvasHeight;
      }

      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
      element.style.top = `${top}px`;

      // Paint in the page's own coordinates, so the canvas can move to any
      // window on the page without rebuilding the artwork twice.
      drawingContext.setTransform(
        pixelRatio,
        0,
        0,
        pixelRatio,
        0,
        -top * pixelRatio
      );
      drawingContext.lineCap = "round";
      drawingContext.lineJoin = "round";
    }

    /**
     * A frame's painting time, smoothed, beside the real painting.
     */
    function draw(known?: ArtworkWindow) {
      const started = performance.now();

      paint(known);

      const spent = performance.now() - started;

      drawMs = drawMs === 0 ? spent : drawMs * 0.92 + spent * 0.08;
    }

    function paint(known?: ArtworkWindow) {
      let width = document.documentElement.clientWidth;
      let height = document.documentElement.clientHeight;
      let fallback = known;

      if (trunks.length > 0 && (width !== networkWidth || height !== networkHeight)) {
        // A scrollbar appeared without a resize event: the page box moved
        // by a few pixels, so the new size is taken and the page measured
        // again, but the roots are not rebuilt — a scrollbar must never
        // pull the artwork back to the logo and grow it again.
        width = document.documentElement.clientWidth;
        height = document.documentElement.clientHeight;
        networkWidth = width;
        networkHeight = height;
        measureWorld();
        // The network kept its path, so the caller's window is stale.
        fallback = undefined;
      }

      if (docBottom <= 0) {
        measureWorld();
        fallback = undefined;
      }

      // The canvas is a window on the page, so inside it the browser
      // scrolls it natively, at exactly the page's speed. The window only
      // moves when the viewport nears one of its edges, and because its
      // bottom follows the page's, the artwork never ends at a fixed depth.
      // The growth loop has just computed the same window, so it reuses it.
      const view =
        fallback ??
        artworkWindow(
          window.scrollY,
          height,
          docBottom,
          windowTop,
          windowHeightBudget(width)
        );
      // A very large display lowers the paint ratio instead of growing the
      // bitmap, so the canvases stay near their pixel budget.
      const pixelRatio = artworkRatio(
        width,
        view.height,
        window.devicePixelRatio
      );

      windowTop = view.top;

      const widthChanged = width !== windowWidth;
      const heightChanged = view.height !== windowHeight;
      windowWidth = width;
      windowHeight = view.height;

      // While the roots grow, the picture changes every frame anyway. A still
      // picture is only repainted when its window has to move.
      if (
        growthPreference.matches &&
        !needsPaint &&
        !widthChanged &&
        !heightChanged &&
        !view.moved
      ) {
        return;
      }

      needsPaint = false;

      prepareLayer(
        rootCanvas,
        rootContext,
        width,
        windowHeight,
        pixelRatio,
        windowTop
      );
      prepareLayer(
        gripsLayer,
        gripContext,
        width,
        windowHeight,
        pixelRatio,
        windowTop
      );

      if (roots.length === 0) {
        rootContext.clearRect(0, windowTop, width, windowHeight);
        gripContext.clearRect(0, windowTop, width, windowHeight);
        return;
      }

      const palette =
        GOLD_PALETTES[
          document.documentElement.dataset.theme === "light" ? "light" : "dark"
        ];
      // The whole window is cleared and rebuilt each frame. Its edges sit a
      // screen away from the viewport, except where the page itself ends,
      // so the window can slide down the page as the reader scrolls. A
      // band near the growth front cannot be repainted on its own: a root's
      // fill is semi-transparent, so cutting through it would leave a step
      // in the ribbon at every frame.
      const top = windowTop;
      const bottom = windowTop + windowHeight;

      // The three main roots, which alone are never limited at the top.
      const mains = new Set(trunks.map((trunk) => trunk.spine));

      rootContext.clearRect(0, windowTop, width, windowHeight);
      gripContext.clearRect(0, windowTop, width, windowHeight);

      // The crown is drawn whenever its glow reaches into the painted
      // window, so the root's base is never cut off at the window's top.
      if (
        anchor.y + CROWN_RADIUS >= windowTop &&
        anchor.y - CROWN_RADIUS <= windowTop + windowHeight
      ) {
        // The base is shown at full strength on the first paint, so the
        // crown never fades in under the reader as a patch of the root
        // changes by itself.
        drawCrown(rootContext, anchor.x, anchor.y, palette, 1);
      }

      for (const root of roots) {
        // Only the three main roots are unbounded at the top: a main
        // root must never lose a visible part near the top of the view
        // (the disappearing-root fix), while a smaller root that has
        // already grown past the window's top is not painted at all —
        // with twice as many offshoots that saves the fill without
        // changing the picture.
        const rootTop = mains.has(root)
          ? Number.NEGATIVE_INFINITY
          : top;

        drawRevealedPath(
          rootContext,
          root.points,
          root.widths,
          root.shades,
          root.lengths,
          revealedLength(root.points, root.lengths, anchor.y + growthFront),
          root.alpha,
          root.fade,
          palette,
          rootTop,
          bottom
        );
      }

      liveBoxes.clear();

      for (const grip of grips) {
        const stored = surfaceByKey.get(grip.surface);
        const tracked = Boolean(
          stored &&
            (transformingSurfaces.has(grip.surface) ||
              transformedSurfaces.has(grip.surface) ||
              animatingSurfaces.has(grip.surface))
        );

        // Forks curl back over their edge, so their points are not sorted
        // and cannot be windowed by y like a root; instead they are skipped
        // when their whole curl lies outside the painted window. A tracked
        // grip is mapped first, because its live border may have moved far
        // from its stored box.
        if (!tracked && (grip.bottom < top || grip.top > bottom)) {
          continue;
        }

        let points = grip.points;
        let widths = grip.widths;
        let outsideLiveBorder = false;

        if (stored && tracked) {
          let live = liveBoxes.get(grip.surface);

          if (live === undefined) {
            const element = surfaceElements.get(grip.surface);

            live = null;

            if (element && element.isConnected) {
              const rect = element.getBoundingClientRect();
              const left = rect.left + window.scrollX;
              const gripTop = rect.top + window.scrollY;

              // Only a panel whose visual border has left its stored layout
              // box (a running swell or collapse, for instance) needs its
              // curls mapped onto the border it shows now.
              if (
                Math.abs(left - stored.left) > 0.01 ||
                Math.abs(gripTop - stored.top) > 0.01 ||
                Math.abs(left + rect.width - stored.right) > 0.01 ||
                Math.abs(gripTop + rect.height - stored.bottom) > 0.01
              ) {
                live = {
                  key: grip.surface,
                  left,
                  top: gripTop,
                  right: left + rect.width,
                  bottom: gripTop + rect.height
                };
              }
            }

            liveBoxes.set(grip.surface, live);
          }

          if (live) {
            const { dx, dy } = edgeFollowDelta(grip.edge, stored, live);
            const count = grip.points.length;

            for (let index = 0; index < count; index += 1) {
              const point = grip.points[index];
              let target = mappedPointPool[index];

              if (!target) {
                target = { x: 0, y: 0 };
                mappedPointPool[index] = target;
              }

              target.x = point.x + dx;
              target.y = point.y + dy;
              mappedPointsScratch[index] = target;
              mappedWidthsScratch[index] = grip.widths[index];
            }

            mappedPointsScratch.length = count;
            mappedWidthsScratch.length = count;
            points = mappedPointsScratch;
            widths = mappedWidthsScratch;

            // A grip whose edge has moved past its anchor (a side grip on a
            // panel collapsing above it) is no longer on the border, so it
            // is hidden until the panel settles and replants its grips.
            const anchor = mappedPointsScratch[0];

            if (anchor) {
              outsideLiveBorder =
                grip.edge === "left" || grip.edge === "right"
                  ? anchor.y < live.top - 1 || anchor.y > live.bottom + 1
                  : anchor.x < live.left - 1 || anchor.x > live.right + 1;
            }
          }
        }

        if (outsideLiveBorder) {
          continue;
        }

        drawRevealedPath(
          gripContext,
          points,
          widths,
          grip.shades,
          grip.lengths,
          grip.grow,
          grip.alpha,
          grip.fade,
          palette,
          Number.NEGATIVE_INFINITY,
          Number.POSITIVE_INFINITY
        );
      }

      rootContext.globalAlpha = 1;
      gripContext.globalAlpha = 1;
    }

    function animate(timestamp: number) {
      frame = 0;

      if (needsMeasure) {
        needsMeasure = false;
        startNetwork();
      }

      if (lastFrame) {
        const interval = timestamp - lastFrame;

        frameMs = frameMs === 0 ? interval : frameMs * 0.92 + interval * 0.08;
      }

      const elapsed = lastFrame
        ? Math.min((timestamp - lastFrame) / 1000, 0.1)
        : 0;
      lastFrame = timestamp;

      refreshSurfaces(timestamp);

      for (const key of transformingSurfaces) {
        const element = surfaceElements.get(key);

        if (!element || !element.isConnected) {
          transformingSurfaces.delete(key);
        }
      }

      for (const key of transformedSurfaces) {
        const element = surfaceElements.get(key);

        if (!element || !element.isConnected) {
          transformedSurfaces.delete(key);
        }
      }

      for (const key of animatingSurfaces) {
        const element = surfaceElements.get(key);

        if (!element || !element.isConnected) {
          animatingSurfaces.delete(key);
        }
      }

      let changed = needsPaint;
      let view: ArtworkWindow | undefined;

      if (!growthPreference.matches) {
        // One steady clock, at the same speed however the reader scrolls:
        // the roots grow on at the same pace, and only into the page the
        // reader can see, instead of jumping ahead of the viewport.
        const stepStarted = performance.now();
        const grew = advanceGrowth(elapsed);
        const gripGrew = advanceGrips(elapsed);
        const stepSpent = performance.now() - stepStarted;

        stepMs = stepMs === 0 ? stepSpent : stepMs * 0.92 + stepSpent * 0.08;
        const next = artworkWindow(
          window.scrollY,
          document.documentElement.clientHeight,
          docBottom,
          windowTop,
          windowHeightBudget(document.documentElement.clientWidth)
        );

        // A scroll also has to move the window, even when the growth is
        // paused, or the page above the window would be left unpainted.
        view = next;
        changed =
          grew ||
          gripGrew ||
          needsPaint ||
          next.moved ||
          transformingSurfaces.size > 0 ||
          animatingSurfaces.size > 0;
      }

      // A root paused at the bottom of the viewport no longer changes
      // anything, so the frame is skipped instead of repainting the whole
      // window until the reader scrolls on.
      if (changed) {
        draw(view);
      }

      if (!growthPreference.matches) {
        // The root grows on until it reaches the bottom of the viewport (or
        // the end of the page) and pauses there; painting is windowed to a
        // few screens, so this stays cheap either way.
        frame = window.requestAnimationFrame(animate);
      } else {
        lastFrame = 0;
      }
    }

    function schedule() {
      if (!frame) {
        frame = window.requestAnimationFrame(animate);
      }
    }

    function handleLayoutChange() {
      needsMeasure = true;
      syncObservedSurfaces();
      schedule();
    }

    function hasRunningAnimations(element: HTMLElement) {
      return element.getAnimations({ subtree: true }).some((animation) => {
        const state: string = animation.playState;

        return (
          state === "running" || state === "pending" || state === "paused"
        );
      });
    }

    function handleAnimationSettle() {
      if (animatingSurfaces.size > 0) {
        handleLayoutChange();
      }
    }

    function handleThemeChange() {
      // Every root changes colour, so the whole window is repainted.
      needsPaint = true;
      schedule();
    }

    function handleScroll() {
      // Move and repaint the window inside the scroll event itself, before
      // the browser paints this frame, so the browser's own scrolling can
      // never show a part of the page the window has not covered yet. While
      // the growth loop is running its next frame moves and paints the
      // window anyway.
      if (!frame) {
        draw();
      }
    }

    function surfaceKeyFor(target: EventTarget | null) {
      if (!(target instanceof Element)) {
        return null;
      }

      const surface = target.closest<HTMLElement>(SURFACE_SELECTOR);

      return surface ? surfaceIdentities.get(surface) ?? null : null;
    }

    function handleTransitionRun(event: Event) {
      const transition = event as TransitionEvent;

      if (transition.propertyName !== "transform") {
        return;
      }

      const key = surfaceKeyFor(transition.target);

      if (!key) {
        return;
      }

      transformingSurfaces.add(key);
      needsPaint = true;
      schedule();
    }

    function handleTransitionFinish(event: Event) {
      const transition = event as TransitionEvent;

      if (transition.propertyName !== "transform") {
        return;
      }

      const key = surfaceKeyFor(transition.target);

      if (!key) {
        return;
      }

      const surface = surfaceElements.get(key);
      const stored = surfaceByKey.get(key);

      if (!surface || !surface.isConnected) {
        transformingSurfaces.delete(key);
        transformedSurfaces.delete(key);
        return;
      }

      // A reversed swell can cancel the old transition after the new one
      // has started, and a child's transition can end while the panel's
      // own is still running, so the panel is let go only once no
      // transform transition is still running anywhere inside it.
      const running = surface
        .getAnimations({ subtree: true })
        .some((animation) => {
          const property = animation as Animation & {
            transitionProperty?: string;
          };
          const state: string = animation.playState;

          return (
            (state === "running" || state === "pending" || state === "paused") &&
            property.transitionProperty === "transform"
          );
        });

      if (!running) {
        transformingSurfaces.delete(key);
      }

      // Remember whether the panel still shows a visual box away from its
      // layout box (a hover held after the swell settles), so a later
      // repaint keeps the little roots on that border.
      if (stored) {
        const rect = surface.getBoundingClientRect();
        const left = rect.left + window.scrollX;
        const top = rect.top + window.scrollY;

        if (
          Math.abs(left - stored.left) > 0.01 ||
          Math.abs(top - stored.top) > 0.01 ||
          Math.abs(left + rect.width - stored.right) > 0.01 ||
          Math.abs(top + rect.height - stored.bottom) > 0.01
        ) {
          transformedSurfaces.add(key);
        } else {
          transformedSurfaces.delete(key);
        }
      }

      needsPaint = true;
      schedule();
    }

    function handleMotionPreference() {
      if (growthPreference.matches) {
        completeGrowth();
      }

      // The growth clock stopped or started, so the already revealed roots
      // have to be repainted on their new setting.
      needsPaint = true;
      schedule();
    }

    const resizeObserver = new ResizeObserver(handleLayoutChange);
    const observedSurfaces = new Set<Element>();
    resizeObserver.observe(document.documentElement);
    resizeObserver.observe(document.body);

    // Every panel is watched for its own size changing, so a panel that
    // grows or shrinks without changing the page's height still has its
    // little roots updated at once.
    function syncObservedSurfaces() {
      const current = new Set<Element>(
        document.querySelectorAll<HTMLElement>(SURFACE_SELECTOR)
      );

      for (const element of observedSurfaces) {
        if (!element.isConnected || !current.has(element)) {
          resizeObserver.unobserve(element);
          observedSurfaces.delete(element);
        }
      }

      current.forEach((element) => {
        if (!observedSurfaces.has(element)) {
          observedSurfaces.add(element);
          resizeObserver.observe(element, { box: "border-box" });
        }
      });
    }

    // A panel can also move when its contents or a sibling change while
    // neither its size nor the page's height changes. Any DOM change
    // outside the artwork canvases is therefore a reason to measure the
    // panels again; the canvases' own style updates are ignored so painting
    // can never feed itself.
    const layoutObserver = new MutationObserver((records) => {
      const changed = records.some(
        (record) =>
          !(
            record.type === "attributes" &&
            (record.target === rootCanvas || record.target === gripsCanvas)
          )
      );

      if (changed) {
        handleLayoutChange();
      }
    });
    layoutObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "open", "aria-expanded"]
    });

    const themeObserver = new MutationObserver(handleThemeChange);
    themeObserver.observe(document.documentElement, {
      attributeFilter: ["data-theme"]
    });

    window.addEventListener("resize", handleLayoutChange);
    window.addEventListener("scroll", handleScroll, { passive: true });
    // An image or font can finish loading without any DOM mutation and,
    // on a page held open by its minimum height, without the page growing:
    // the panels below it still move, so they are measured again.
    document.addEventListener("load", handleLayoutChange, true);
    document.fonts.addEventListener("loadingdone", handleLayoutChange);
    document.addEventListener("transitionrun", handleTransitionRun, true);
    document.addEventListener("transitionend", handleTransitionFinish, true);
    document.addEventListener("transitioncancel", handleTransitionFinish, true);
    document.addEventListener("transitionend", handleAnimationSettle, true);
    document.addEventListener("transitioncancel", handleAnimationSettle, true);
    document.addEventListener("animationend", handleAnimationSettle, true);
    document.addEventListener("animationcancel", handleAnimationSettle, true);
    growthPreference.addEventListener("change", handleMotionPreference);

    startNetwork();

    if (!growthPreference.matches) {
      // A small head start means the root is already peeking out from beneath
      // the nav bar on the first paint, before any animation frame runs.
      advanceGrowth(0.3);
      advanceGrips(0.3);
    }

    // Paint once immediately so the artwork exists even before the first
    // animation frame (a hidden or throttled tab would otherwise stay blank).
    draw();
    schedule();

    return () => {
      resizeObserver.disconnect();
      layoutObserver.disconnect();
      themeObserver.disconnect();
      observedSurfaces.clear();
      restartRef.current = null;
      window.__nativProbe = undefined;
      window.removeEventListener("resize", handleLayoutChange);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("load", handleLayoutChange, true);
      document.fonts.removeEventListener("loadingdone", handleLayoutChange);
      document.removeEventListener("transitionrun", handleTransitionRun, true);
      document.removeEventListener("transitionend", handleTransitionFinish, true);
      document.removeEventListener("transitioncancel", handleTransitionFinish, true);
      document.removeEventListener("transitionend", handleAnimationSettle, true);
      document.removeEventListener("transitioncancel", handleAnimationSettle, true);
      document.removeEventListener("animationend", handleAnimationSettle, true);
      document.removeEventListener("animationcancel", handleAnimationSettle, true);
      growthPreference.removeEventListener("change", handleMotionPreference);
      surfaceElements.clear();

      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="root-background" aria-hidden="true" />
      <canvas ref={gripsRef} className="root-grips" aria-hidden="true" />
    </>
  );
}
