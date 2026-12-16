"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getVerificationBadgeTitle, getVerificationIssuedLabel } from "@/lib/verification";

export type VerificationSealVariant = "founder" | "standard" | "creator";

const sealStyles: Record<VerificationSealVariant, {
  title: string;
  highlight: string;
  midtone: string;
  shadow: string;
}> = {
  founder: {
    title: getVerificationBadgeTitle("founder"),
    highlight: "#fff1a8",
    midtone: "#e5b943",
    shadow: "#8c6118"
  },
  standard: {
    title: getVerificationBadgeTitle("standard"),
    highlight: "#c6e7ff",
    midtone: "#4da5e8",
    shadow: "#205b9c"
  },
  creator: {
    title: getVerificationBadgeTitle("creator"),
    highlight: "#c9f4c8",
    midtone: "#55bd72",
    shadow: "#24713d"
  }
};

type TooltipPosition = {
  left: number;
  top: number;
  placement: "above" | "below";
};

export function VerifiedSeal({
  className,
  variant = "standard",
  userId
}: {
  className: string;
  variant?: VerificationSealVariant;
  /** The account the seal belongs to; its date appears in the tooltip. */
  userId?: string;
}) {
  const gradientId = `verified-seal-${useId().replaceAll(":", "")}`;
  const style = sealStyles[variant];
  const issuedLabel = getVerificationIssuedLabel(userId);
  const sealRef = useRef<HTMLSpanElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tooltip, setTooltip] = useState<TooltipPosition | null>(null);

  const cancelHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const showTooltip = useCallback(() => {
    cancelHide();
    const seal = sealRef.current;
    if (!seal) {
      return;
    }

    const rect = seal.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }

    // Prefer above the badge, but drop below when the badge sits near the top
    // of the viewport. The horizontal halves keep the card on screen.
    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement = spaceAbove >= 96 || spaceAbove >= spaceBelow ? "above" : "below";
    const halfWidth = Math.min(130, (window.innerWidth - 24) / 2);
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, 12 + halfWidth),
      window.innerWidth - 12 - halfWidth
    );

    setTooltip({
      left,
      top: placement === "above" ? rect.top - 8 : rect.bottom + 8,
      placement
    });
  }, [cancelHide]);

  const hideTooltip = useCallback(() => {
    cancelHide();
    setTooltip(null);
  }, [cancelHide]);

  // Keep the card open while the pointer crosses the gap onto it.
  const hideTooltipSoon = useCallback(() => {
    cancelHide();
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      setTooltip(null);
    }, 140);
  }, [cancelHide]);

  useEffect(() => () => cancelHide(), [cancelHide]);

  // A fixed card must not stay behind when the page or a list scrolls.
  // Escape also dismisses it without moving the pointer.
  useEffect(() => {
    if (!tooltip) {
      return;
    }

    const hide = () => setTooltip(null);
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        hide();
      }
    }

    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [tooltip]);

  return (
    <>
      <span
        ref={sealRef}
        className={`verified-seal ${className}`}
        role="img"
        aria-label={issuedLabel ? `${style.title}, earned ${issuedLabel}` : style.title}
        onPointerEnter={(event) => {
          // Hover effects are for mouse and pen. A tap keeps its normal action.
          if (event.pointerType !== "touch") {
            showTooltip();
          }
        }}
        onPointerLeave={hideTooltipSoon}
        onPointerCancel={hideTooltip}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={style.highlight} />
              <stop offset="0.52" stopColor={style.midtone} />
              <stop offset="1" stopColor={style.shadow} />
            </linearGradient>
          </defs>
          <path d="m12 1.2 2.7 2 3.4-.2 1.4 3.1 3 1.7-.6 3.4 1.4 3.1-2.4 2.5-.4 3.4-3.3.9L15 23l-3-1.5L9 23l-2.2-2.3-3.3-.9-.4-3.4L.7 14l1.4-3.1-.6-3.4 3-1.7 1.4-3.1 3.4.2z" fill={`url(#${gradientId})`} stroke={style.shadow} strokeLinejoin="round" />
          <path d="m7.5 12.2 3 3 6.2-6.4" fill="none" stroke="#fffdf3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        </svg>
      </span>
      {tooltip
        ? createPortal(
            <span
              className="verified-seal-tooltip"
              data-placement={tooltip.placement}
              style={{ left: tooltip.left, top: tooltip.top }}
              role="tooltip"
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") {
                  cancelHide();
                }
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== "touch") {
                  hideTooltipSoon();
                }
              }}
            >
              <strong>{style.title}</strong>
              {issuedLabel ? <span>Earned {issuedLabel}</span> : null}
            </span>,
            document.body
          )
        : null}
    </>
  );
}
