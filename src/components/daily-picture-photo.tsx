"use client";

import { useCallback, useRef, useState } from "react";
import { PostImageViewer } from "@/components/post-image-viewer";

/**
 * A Daily Picture that opens in the same large viewer as a post photo.
 * Focus returns to the picture button when the viewer closes.
 */
export function DailyPicturePhotoView({
  src,
  alt,
  className,
  buttonClassName,
  loading
}: {
  src: string;
  alt: string;
  className?: string;
  buttonClassName?: string;
  loading?: "eager" | "lazy";
}) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closeViewer = useCallback(() => {
    setViewerOpen(false);
    triggerRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        className={`daily-picture-photo-button${buttonClassName ? ` ${buttonClassName}` : ""}`}
        type="button"
        aria-label={`View full size: ${alt}`}
        onClick={() => setViewerOpen(true)}
      >
        <img
          className={className}
          src={src}
          alt={alt}
          loading={loading}
        />
      </button>
      {viewerOpen ? (
        <PostImageViewer
          images={[{ url: src, alt }]}
          initialIndex={0}
          onClose={closeViewer}
        />
      ) : null}
    </>
  );
}
