export type CapturePoint = {
  x: number;
  y: number;
};

export type CaptureSize = {
  width: number;
  height: number;
};

export type CaptureRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const MIN_CLIP_SELECTION_PX = 12;
export const KEYBOARD_CLIP_STEP_PX = 24;

export type MobileDeviceHints = {
  userAgent: string;
  mobileHint?: boolean | null;
  maxTouchPoints?: number;
};

/**
 * Phones and tablets open the camera input directly. iPadOS asks for desktop
 * sites and reports a Mac user agent, even with a trackpad. Macs do not have
 * touch screens, so touch points on a Mac user agent mark an iPad.
 */
export function isMobileDevice({
  userAgent,
  mobileHint = null,
  maxTouchPoints = 0
}: MobileDeviceHints) {
  if (mobileHint === true) {
    return true;
  }

  if (/Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(userAgent)) {
    return true;
  }

  return maxTouchPoints > 1 && /Macintosh/i.test(userAgent);
}

export function detectMobileDevice() {
  if (typeof navigator === "undefined") {
    return false;
  }

  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };

  return isMobileDevice({
    userAgent: navigator.userAgent,
    mobileHint: nav.userAgentData?.mobile ?? null,
    maxTouchPoints: navigator.maxTouchPoints ?? 0
  });
}

/** Screen-share dismissal and denial use the same browser error name. */
export function isScreenShareDismissed(error: unknown) {
  const name = getErrorName(error);
  return name === "AbortError" || name === "NotAllowedError" || name === "PermissionDeniedError";
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

export function createClipRect(
  start: CapturePoint,
  end: CapturePoint,
  bounds: CaptureSize
): CaptureRect {
  const left = clamp(Math.min(start.x, end.x), 0, bounds.width);
  const right = clamp(Math.max(start.x, end.x), 0, bounds.width);
  const top = clamp(Math.min(start.y, end.y), 0, bounds.height);
  const bottom = clamp(Math.max(start.y, end.y), 0, bounds.height);

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top
  };
}

export function isUsableClipRect(
  rect: CaptureRect | null | undefined,
  minimum = MIN_CLIP_SELECTION_PX
) {
  return Boolean(
    rect &&
      Number.isFinite(rect.width) &&
      Number.isFinite(rect.height) &&
      rect.width >= minimum &&
      rect.height >= minimum
  );
}

export function createCenteredClipRect(bounds: CaptureSize, fraction = 0.6): CaptureRect {
  const safeFraction = clamp(Number.isFinite(fraction) ? fraction : 0.6, 0, 1);
  const width = Math.min(
    bounds.width,
    Math.max(MIN_CLIP_SELECTION_PX, Math.round(bounds.width * safeFraction))
  );
  const height = Math.min(
    bounds.height,
    Math.max(MIN_CLIP_SELECTION_PX, Math.round(bounds.height * safeFraction))
  );

  return {
    x: Math.max(0, Math.round((bounds.width - width) / 2)),
    y: Math.max(0, Math.round((bounds.height - height) / 2)),
    width,
    height
  };
}

export function moveClipRect(
  rect: CaptureRect,
  dx: number,
  dy: number,
  bounds: CaptureSize
): CaptureRect {
  return {
    ...rect,
    x: clamp(rect.x + dx, 0, Math.max(0, bounds.width - rect.width)),
    y: clamp(rect.y + dy, 0, Math.max(0, bounds.height - rect.height))
  };
}

export function resizeClipRect(
  rect: CaptureRect,
  dx: number,
  dy: number,
  bounds: CaptureSize,
  minimum = MIN_CLIP_SELECTION_PX
): CaptureRect {
  const maxWidth = Math.max(0, bounds.width - rect.x);
  const maxHeight = Math.max(0, bounds.height - rect.y);

  return {
    ...rect,
    width: clamp(rect.width + dx, Math.min(minimum, maxWidth), maxWidth),
    height: clamp(rect.height + dy, Math.min(minimum, maxHeight), maxHeight)
  };
}

/** Whole source pixels covered by the selection, ready for canvas drawing. */
export function getCropPixels(rect: CaptureRect, bounds: CaptureSize): CaptureRect {
  const left = clamp(Math.floor(rect.x), 0, bounds.width);
  const top = clamp(Math.floor(rect.y), 0, bounds.height);
  const right = clamp(Math.ceil(rect.x + rect.width), 0, bounds.width);
  const bottom = clamp(Math.ceil(rect.y + rect.height), 0, bounds.height);

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top)
  };
}

export type MediaCaptureKind = "camera" | "screen";

function getErrorName(error: unknown) {
  if (typeof error !== "object" || error === null || !("name" in error)) {
    return "";
  }

  const name = (error as { name?: unknown }).name;
  return typeof name === "string" ? name : "";
}

/** A blank message means the person cancelled, so no error needs to show. */
export function getMediaCaptureError(error: unknown, kind: MediaCaptureKind) {
  const name = getErrorName(error);

  if (kind === "camera") {
    switch (name) {
      case "NotAllowedError":
      case "PermissionDeniedError":
      case "SecurityError":
        return "Camera access was blocked. Allow camera access in your browser and try again.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "No camera was found on this device. Go back and choose Capture a screenshot instead.";
      case "NotReadableError":
      case "TrackStartError":
        return "The camera is busy or could not start. Close other camera apps and try again.";
      case "OverconstrainedError":
        return "This camera could not match the requested settings. Try again.";
      default:
        return "The camera could not open. Go back and choose Capture a screenshot instead.";
    }
  }

  switch (name) {
    case "AbortError":
      return "";
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "No screen was shared. Allow screen sharing and try again.";
    case "SecurityError":
      return "Screen capture is blocked in this browser. Choose Open camera instead.";
    case "NotFoundError":
      return "No screen was found to capture. Try again.";
    case "NotReadableError":
      return "The screen could not be captured. Try again.";
    default:
      return "The screen could not be captured. Try again.";
  }
}
