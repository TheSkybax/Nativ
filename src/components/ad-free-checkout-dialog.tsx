"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AD_FREE_DEMO_NOTE,
  AD_FREE_PRICE_LABEL,
  AD_FREE_PERIOD_DAYS
} from "@/lib/ad-free";

const AD_FREE_PAYMENT_DELAY_MS = 700;

/**
 * Pop-up that simulates the weekly ad-free payment. It follows the app's
 * modal behavior: portal, focus trap, Escape, backdrop click, scroll lock
 * and an inert app shell. No card details are collected or charged.
 */
export function AdFreeCheckoutDialog({
  onClose,
  onPay
}: {
  onClose: () => void;
  onPay: () => boolean;
}) {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const payButtonRef = useRef<HTMLButtonElement | null>(null);
  const payingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const onCloseRef = useRef(onClose);
  const onPayRef = useRef(onPay);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
    onPayRef.current = onPay;
  }, [onClose, onPay]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const releaseDialog = useCallback(() => {
    if (payingRef.current) {
      return;
    }
    // Remove inert before the parent returns focus to the subscribe button.
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        releaseDialog();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), [href], [tabindex='0']"
        )
      ].filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (shell && !wasInert) {
        shell.removeAttribute("inert");
      }
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [releaseDialog]);

  function handlePay() {
    if (payingRef.current) {
      return;
    }

    setError("");
    payingRef.current = true;
    setPaying(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (!mountedRef.current) {
        return;
      }

      payingRef.current = false;
      setPaying(false);
      if (onPayRef.current()) {
        document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
        onCloseRef.current();
        return;
      }

      setError(
        "We could not start ad-free in this browser. Check your browser storage and try again."
      );
      window.requestAnimationFrame(() => {
        if (mountedRef.current) {
          payButtonRef.current?.focus();
        }
      });
    }, AD_FREE_PAYMENT_DELAY_MS);
  }

  return createPortal(
    <div className="ad-free-checkout" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="ad-free-checkout-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={paying || undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ad-free-checkout-head">
          <div>
            <p className="eyebrow">Ad-free · Demo payment</p>
            <h2 id={titleId}>Complete your ad-free plan</h2>
          </div>
          <button
            ref={closeButtonRef}
            className="ad-free-checkout-close"
            type="button"
            aria-label="Close payment pop-up"
            disabled={paying}
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="ad-free-checkout-body">
          <p className="ad-free-checkout-copy" id={descriptionId}>
            Pay {AD_FREE_PRICE_LABEL} per week to hide banner and sidebar ads across
            Nativ. Sponsored posts in Discovery stay hidden unless you opt in.
          </p>

          <div className="ad-free-checkout-order" aria-label="Order summary">
            <div className="ad-free-checkout-row">
              <span>Nativ ad-free · 1 week</span>
              <strong>{AD_FREE_PRICE_LABEL}</strong>
            </div>
            <div className="ad-free-checkout-row ad-free-checkout-total">
              <span>Due today</span>
              <strong>{AD_FREE_PRICE_LABEL}</strong>
            </div>
            <p className="ad-free-checkout-order-note">
              Covers {AD_FREE_PERIOD_DAYS} days. Cancel any time; ad-free stays on
              through the week you paid.
            </p>
          </div>

          <div className="ad-free-checkout-method">
            <span className="ad-free-checkout-card" aria-hidden="true">
              <span className="ad-free-checkout-card-chip" />
              <span className="ad-free-checkout-card-digits">•••• 4242</span>
            </span>
            <div>
              <strong>Demo card</strong>
              <span>Simulated payment method. No real card is needed.</span>
            </div>
          </div>

          <p className="ad-free-checkout-demo">{AD_FREE_DEMO_NOTE}</p>

          {error ? (
            <p className="account-settings-error" role="alert">
              {error}
            </p>
          ) : null}
          {paying ? (
            <p className="ad-free-checkout-status" role="status">
              Processing your demo payment…
            </p>
          ) : null}
        </div>

        <div className="ad-free-checkout-actions">
          <button
            className="ad-free-checkout-cancel"
            type="button"
            disabled={paying}
            onClick={releaseDialog}
          >
            Cancel
          </button>
          <button
            ref={payButtonRef}
            className="primary-action ad-free-checkout-pay"
            type="button"
            disabled={paying}
            onClick={handlePay}
          >
            {paying ? "Processing payment…" : `Pay ${AD_FREE_PRICE_LABEL}`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
