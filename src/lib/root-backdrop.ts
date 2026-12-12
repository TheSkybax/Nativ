export type RectLike = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

export type CanvasSampleRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const ROOT_INK_ALPHA_THRESHOLD = 12;

/**
 * Maps a heading's CSS-pixel box onto a canvas bitmap. The root canvases are
 * painted at a device-pixel ratio, so a heading near the top of the page must
 * be scaled before its pixels can be read.
 */
export function getCanvasSampleRect(
  heading: RectLike,
  canvas: RectLike,
  canvasWidth: number,
  canvasHeight: number
): CanvasSampleRect | null {
  if (
    heading.width <= 0 ||
    heading.height <= 0 ||
    canvas.width <= 0 ||
    canvas.height <= 0 ||
    canvasWidth <= 0 ||
    canvasHeight <= 0
  ) {
    return null;
  }

  const scaleX = canvasWidth / canvas.width;
  const scaleY = canvasHeight / canvas.height;
  const left = Math.max(0, Math.floor((heading.left - canvas.left) * scaleX));
  const top = Math.max(0, Math.floor((heading.top - canvas.top) * scaleY));
  const right = Math.min(
    canvasWidth,
    Math.ceil((heading.right - canvas.left) * scaleX)
  );
  const bottom = Math.min(
    canvasHeight,
    Math.ceil((heading.bottom - canvas.top) * scaleY)
  );

  if (right <= left || bottom <= top) {
    return null;
  }

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top
  };
}

/** The root canvases are transparent except for the gold artwork. */
export function hasRootInk(
  pixels: Uint8ClampedArray,
  threshold = ROOT_INK_ALPHA_THRESHOLD
) {
  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] > threshold) {
      return true;
    }
  }

  return false;
}
