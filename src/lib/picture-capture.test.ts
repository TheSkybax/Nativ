import { describe, expect, it } from "vitest";
import {
  MIN_CLIP_SELECTION_PX,
  createCenteredClipRect,
  createClipRect,
  getCropPixels,
  getMediaCaptureError,
  isMobileDevice,
  isScreenShareDismissed,
  isUsableClipRect,
  moveClipRect,
  resizeClipRect
} from "./picture-capture";

describe("mobile capture detection", () => {
  it("treats phones and tablets as mobile", () => {
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"
      })
    ).toBe(true);
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"
      })
    ).toBe(true);
    expect(isMobileDevice({ userAgent: "Mozilla/5.0", mobileHint: true })).toBe(true);
  });

  it("treats iPadOS desktop sites as mobile, including with a trackpad", () => {
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15",
        maxTouchPoints: 5
      })
    ).toBe(true);
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        maxTouchPoints: 10
      })
    ).toBe(false);
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15"
      })
    ).toBe(false);
  });

  it("treats desktop computers as computers", () => {
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        mobileHint: false
      })
    ).toBe(false);
    expect(
      isMobileDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15"
      })
    ).toBe(false);
    expect(isMobileDevice({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)" })).toBe(false);
  });
});

describe("screenshot clip selection", () => {
  const bounds = { width: 1920, height: 1080 };

  it("turns any drag direction into a box inside the image", () => {
    expect(createClipRect({ x: 600, y: 400 }, { x: 200, y: 100 }, bounds)).toEqual({
      x: 200,
      y: 100,
      width: 400,
      height: 300
    });
    expect(createClipRect({ x: -50, y: -20 }, { x: 2000, y: 1200 }, bounds)).toEqual({
      x: 0,
      y: 0,
      width: 1920,
      height: 1080
    });
  });

  it("refuses boxes that are too small to use", () => {
    expect(isUsableClipRect(null)).toBe(false);
    expect(isUsableClipRect({ x: 0, y: 0, width: MIN_CLIP_SELECTION_PX - 1, height: 100 })).toBe(false);
    expect(isUsableClipRect({ x: 0, y: 0, width: MIN_CLIP_SELECTION_PX, height: MIN_CLIP_SELECTION_PX })).toBe(true);
  });

  it("starts keyboard selection in the center", () => {
    expect(createCenteredClipRect(bounds)).toEqual({
      x: 384,
      y: 216,
      width: 1152,
      height: 648
    });
    expect(createCenteredClipRect({ width: 8, height: 8 })).toEqual({
      x: 0,
      y: 0,
      width: 8,
      height: 8
    });
  });

  it("moves a selection inside the image and changes its size safely", () => {
    const selection = { x: 100, y: 100, width: 300, height: 200 };

    expect(moveClipRect(selection, -500, -500, bounds)).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 200
    });
    expect(moveClipRect(selection, 5000, 5000, bounds)).toEqual({
      x: 1620,
      y: 880,
      width: 300,
      height: 200
    });
    expect(resizeClipRect(selection, 9999, 9999, bounds)).toEqual({
      x: 100,
      y: 100,
      width: 1820,
      height: 980
    });
    expect(resizeClipRect(selection, -9999, -9999, bounds)).toEqual({
      x: 100,
      y: 100,
      width: MIN_CLIP_SELECTION_PX,
      height: MIN_CLIP_SELECTION_PX
    });
  });

  it("rounds the selection out to whole source pixels within bounds", () => {
    expect(getCropPixels({ x: 10.4, y: 20.2, width: 100.2, height: 50.4 }, bounds)).toEqual({
      x: 10,
      y: 20,
      width: 101,
      height: 51
    });
    expect(getCropPixels({ x: 1900, y: 1060, width: 100, height: 100 }, bounds)).toEqual({
      x: 1900,
      y: 1060,
      width: 20,
      height: 20
    });
  });
});

describe("capture error messages", () => {
  it("explains camera problems without offering a photo file", () => {
    expect(getMediaCaptureError({ name: "NotAllowedError" }, "camera")).toContain("Camera access was blocked");
    expect(getMediaCaptureError({ name: "NotFoundError" }, "camera")).toContain("No camera was found");
    expect(getMediaCaptureError(new Error("nope"), "camera")).toContain("could not open");
    expect(getMediaCaptureError({ name: "NotFoundError" }, "camera")).not.toContain("photo file");
    expect(getMediaCaptureError(new Error("nope"), "camera")).not.toContain("photo file");
  });

  it("treats a dismissed screen picker as a quiet return", () => {
    expect(getMediaCaptureError({ name: "AbortError" }, "screen")).toBe("");
    expect(getMediaCaptureError({ name: "NotAllowedError" }, "screen")).toBe(
      "No screen was shared. Allow screen sharing and try again."
    );
    expect(isScreenShareDismissed({ name: "AbortError" })).toBe(true);
    expect(isScreenShareDismissed({ name: "NotAllowedError" })).toBe(true);
    expect(isScreenShareDismissed({ name: "NotFoundError" })).toBe(false);
  });

  it("explains real screen capture failures without offering a photo file", () => {
    expect(getMediaCaptureError({ name: "NotFoundError" }, "screen")).toContain("No screen was found");
    expect(getMediaCaptureError({ name: "SecurityError" }, "screen")).toContain("blocked");
    expect(getMediaCaptureError({ name: "SecurityError" }, "screen")).not.toContain("photo file");
    expect(getMediaCaptureError(new Error("nope"), "screen")).toBe("The screen could not be captured. Try again.");
  });
});
