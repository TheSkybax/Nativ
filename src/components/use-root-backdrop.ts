"use client";

import { useEffect, type RefObject } from "react";
import {
  getCanvasSampleRect,
  hasRootInk,
  ROOT_INK_ALPHA_THRESHOLD
} from "@/lib/root-backdrop";

const CHECK_INTERVAL_MS = 100;
const BACKDROP_CLASS = "has-root-backdrop";

function canvasHasRootInk(
  canvas: HTMLCanvasElement,
  heading: DOMRect,
  scratch: HTMLCanvasElement,
  scratchContext: CanvasRenderingContext2D
) {
  const canvasRect = canvas.getBoundingClientRect();
  const sample = getCanvasSampleRect(
    heading,
    canvasRect,
    canvas.width,
    canvas.height
  );
  if (!sample) {
    return false;
  }

  try {
    if (scratch.width !== sample.width || scratch.height !== sample.height) {
      scratch.width = sample.width;
      scratch.height = sample.height;
    }
    scratchContext.clearRect(0, 0, sample.width, sample.height);
    // Copy the small heading area into a readback-friendly canvas. Reading the
    // large animated canvas directly makes Chrome warn about repeated reads.
    scratchContext.drawImage(
      canvas,
      sample.x,
      sample.y,
      sample.width,
      sample.height,
      0,
      0,
      sample.width,
      sample.height
    );
    const pixels = scratchContext.getImageData(
      0,
      0,
      sample.width,
      sample.height
    ).data;
    return hasRootInk(pixels, ROOT_INK_ALPHA_THRESHOLD);
  } catch {
    return false;
  }
}

/**
 * Adds a panel-colored backdrop to a heading only while the gold root
 * artwork is painted underneath it. The roots grow over time, so the check
 * repeats instead of running once on mount.
 */
export function useRootBackdrop<T extends HTMLElement>(ref: RefObject<T | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const scratch = document.createElement("canvas");
    const scratchContext = scratch.getContext("2d", { willReadFrequently: true });
    if (!scratchContext) {
      return;
    }

    let active = false;
    const update = () => {
      const rect = element.getBoundingClientRect();
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight;
      let next = false;
      const isDark = document.documentElement.dataset.theme !== "light";

      if (visible && isDark && document.visibilityState === "visible") {
        const canvases = document.querySelectorAll<HTMLCanvasElement>(
          ".root-background, .root-grips"
        );
        for (const canvas of canvases) {
          if (canvasHasRootInk(canvas, rect, scratch, scratchContext)) {
            next = true;
            break;
          }
        }
      }

      if (next !== active) {
        active = next;
        element.classList.toggle(BACKDROP_CLASS, next);
      }
    };

    update();
    const interval = window.setInterval(update, CHECK_INTERVAL_MS);
    window.addEventListener("resize", update);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("resize", update);
      element.classList.remove(BACKDROP_CLASS);
    };
  }, [ref]);
}
