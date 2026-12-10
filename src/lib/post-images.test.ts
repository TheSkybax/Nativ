import { describe, expect, it } from "vitest";
import { getAdjacentImageIndex, getImageFileError, maxPostImageBytes } from "./post-images";

describe("image viewer navigation", () => {
  it("moves forward and wraps to the first image", () => {
    expect(getAdjacentImageIndex(0, 1, 3)).toBe(1);
    expect(getAdjacentImageIndex(2, 1, 3)).toBe(0);
  });

  it("moves backward and wraps to the last image", () => {
    expect(getAdjacentImageIndex(0, -1, 3)).toBe(2);
    expect(getAdjacentImageIndex(1, -1, 3)).toBe(0);
  });

  it("stays on the only image", () => {
    expect(getAdjacentImageIndex(0, 1, 1)).toBe(0);
    expect(getAdjacentImageIndex(0, -1, 1)).toBe(0);
  });

  it("handles an empty list safely", () => {
    expect(getAdjacentImageIndex(0, 1, 0)).toBe(0);
  });
});

describe("image upload limits", () => {
  it("accepts an image at the limit and refuses one byte more", () => {
    expect(getImageFileError({ name: "ok.png", type: "image/png", size: maxPostImageBytes })).toBeNull();
    expect(getImageFileError({ name: "big.png", type: "image/png", size: maxPostImageBytes + 1 }))
      .toBe('"big.png" is larger than 20 MB.');
  });

  it("refuses a file that is not an image", () => {
    expect(getImageFileError({ name: "notes.txt", type: "text/plain", size: 12 }))
      .toBe('"notes.txt" is not an image.');
  });
});
