"use client";

import { useRef, type ReactNode } from "react";
import { useRootBackdrop } from "./use-root-backdrop";

export function FeedEndMessage({ children }: { children: ReactNode }) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  useRootBackdrop(backdropRef);

  return (
    <div ref={backdropRef} className="feed-end-backdrop root-backdrop-target">
      <p className="feed-end-message">{children}</p>
    </div>
  );
}
