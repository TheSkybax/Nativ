"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getAdjacentImageIndex, type PostImage } from "@/lib/post-images";

export function PostImageViewer({
  images,
  initialIndex,
  onClose
}: {
  images: readonly PostImage[];
  initialIndex: number;
  onClose: () => void;
}) {
  const multiple = images.length > 1;
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  // Native pixel size of the image on screen, so a small image is never
  // mistaken for one that was upscaled badly.
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const stepImage = useCallback((direction: -1 | 1) => {
    setActiveIndex((index) => getAdjacentImageIndex(index, direction, images.length));
  }, [images.length]);

  useEffect(() => {
    setImageDimensions(null);
  }, [activeIndex]);

  const releaseViewer = useCallback(() => {
    // Remove inert before the parent returns focus to the image button.
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onClose();
  }, [onClose]);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        releaseViewer();
        return;
      }

      if (event.key === "Tab" && viewerRef.current) {
        const focusable = [...viewerRef.current.querySelectorAll<HTMLButtonElement>("button")];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }

      if (!multiple) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepImage(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepImage(-1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (shell && !wasInert) {
        shell.removeAttribute("inert");
      }
      document.body.style.overflow = previousOverflow;
    };
  }, [multiple, releaseViewer, stepImage]);

  const activeImage = images[activeIndex];

  if (!activeImage) {
    return null;
  }

  return createPortal(
    <div className="image-viewer" onClick={releaseViewer}>
      <div
        ref={viewerRef}
        className="image-viewer-frame"
        role="dialog"
        aria-modal="true"
        aria-label="Image viewer"
      >
        <img
          className="image-viewer-image"
          src={activeImage.url}
          alt={activeImage.alt ?? "Full-size image"}
          onClick={(event) => event.stopPropagation()}
          onLoad={(event) => {
            const image = event.currentTarget;
            setImageDimensions({ width: image.naturalWidth, height: image.naturalHeight });
          }}
        />
        {imageDimensions ? (
          <p className="image-viewer-size">
            <span className="sr-only">Image size: </span>
            {imageDimensions.width} × {imageDimensions.height} px
          </p>
        ) : null}
        {multiple ? (
          <>
            <button
              className="image-viewer-arrow image-viewer-arrow-previous"
              type="button"
              aria-label="Previous image"
              onClick={(event) => {
                event.stopPropagation();
                stepImage(-1);
              }}
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              className="image-viewer-arrow image-viewer-arrow-next"
              type="button"
              aria-label="Next image"
              onClick={(event) => {
                event.stopPropagation();
                stepImage(1);
              }}
            >
              <span aria-hidden="true">→</span>
            </button>
            <p className="image-viewer-count">{activeIndex + 1} of {images.length}</p>
          </>
        ) : null}
        <p className="sr-only" role="status">
          Image {activeIndex + 1} of {images.length}
          {activeImage.alt ? `: ${activeImage.alt}` : ""}
          {imageDimensions
            ? `, ${imageDimensions.width} by ${imageDimensions.height} pixels`
            : ""}
        </p>
        <button
          ref={closeButtonRef}
          className="image-viewer-close"
          type="button"
          aria-label="Close image viewer"
          onClick={(event) => {
            event.stopPropagation();
            releaseViewer();
          }}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>,
    document.body
  );
}
