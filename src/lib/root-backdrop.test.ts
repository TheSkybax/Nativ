import { describe, expect, it } from "vitest";
import { getCanvasSampleRect, hasRootInk } from "./root-backdrop";

describe("root backdrop sampling", () => {
  it("maps a heading from CSS pixels into canvas pixels", () => {
    const heading = { left: 100, top: 50, right: 300, bottom: 90, width: 200, height: 40 };
    const canvas = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };

    expect(getCanvasSampleRect(heading, canvas, 1600, 1200)).toEqual({
      x: 200,
      y: 100,
      width: 400,
      height: 80
    });
  });

  it("clips a heading to the painted part of the canvas", () => {
    const heading = { left: -20, top: 580, right: 100, bottom: 620, width: 120, height: 40 };
    const canvas = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };

    expect(getCanvasSampleRect(heading, canvas, 800, 600)).toEqual({
      x: 0,
      y: 580,
      width: 100,
      height: 20
    });
  });

  it("returns null when the heading is outside the canvas", () => {
    const heading = { left: 900, top: 50, right: 1000, bottom: 90, width: 100, height: 40 };
    const canvas = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };

    expect(getCanvasSampleRect(heading, canvas, 800, 600)).toBeNull();
  });

  it("finds visible gold ink and ignores transparent pixels", () => {
    expect(hasRootInk(new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 8]))).toBe(false);
    expect(hasRootInk(new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 40]))).toBe(true);
  });
});
