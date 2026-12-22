"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  AD_FREE_DEMO_NOTE,
  AD_FREE_DISCLOSURE,
  AD_FREE_PRICE_LABEL
} from "@/lib/ad-free";
import { useAdFree } from "./ad-free-provider";
import { AdFreeCheckoutDialog } from "./ad-free-checkout-dialog";

const planDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric"
});

function formatPlanDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : planDateFormatter.format(date);
}

export function AdFreePanel() {
  const adFree = useAdFree();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const wasAdFreeRef = useRef(false);
  const subscription = adFree.subscription;
  const endDate = subscription ? formatPlanDate(subscription.currentPeriodEnd) : "";
  const canceled = Boolean(subscription?.canceledAt);

  // The "Go ad-free!" link opens /settings#ad-free. The panel can mount after
  // the session is read, so scroll to it once its saved plan is ready.
  useEffect(() => {
    if (!adFree.loaded) {
      return;
    }

    let frame = 0;
    function scrollToSection() {
      if (window.location.hash !== "#ad-free") {
        return;
      }
      frame = window.requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView({ block: "start" });
        sectionRef.current?.focus({ preventScroll: true });
      });
    }

    scrollToSection();
    window.addEventListener("hashchange", scrollToSection);
    return () => {
      window.removeEventListener("hashchange", scrollToSection);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [adFree.loaded]);

  // Clear an old payment or cancel notice if the paid week ends on screen.
  useEffect(() => {
    if (wasAdFreeRef.current && !adFree.isAdFree) {
      setNotice("");
    }
    wasAdFreeRef.current = adFree.isAdFree;
  }, [adFree.isAdFree]);

  function handlePayment() {
    if (!adFree.startAdFree()) {
      setNotice("");
      return false;
    }
    setError("");
    setNotice("Payment complete. Ad-free is on for 7 days.");
    window.requestAnimationFrame(() => {
      sectionRef.current?.focus({ preventScroll: true });
    });
    return true;
  }

  function handleCancel() {
    if (!adFree.cancelAdFree()) {
      setNotice("");
      setError(
        "We could not cancel your subscription in this browser. Check your browser storage and try again."
      );
      return;
    }
    setError("");
    setNotice(
      `Your subscription is canceled. Ad-free stays on through ${endDate || "the end of this week"}.`
    );
    window.requestAnimationFrame(() => {
      sectionRef.current?.focus({ preventScroll: true });
    });
  }

  function handleDiscoveryChange(event: ChangeEvent<HTMLInputElement>) {
    const showSponsored = event.target.checked;
    if (!adFree.setDiscoverySponsored(showSponsored)) {
      setNotice("");
      setError("Your Discovery choice could not be saved. Try again.");
      return;
    }
    setError("");
    setNotice(
      showSponsored
        ? "Sponsored posts will show in your Discovery feed."
        : "Sponsored posts are hidden from your Discovery feed."
    );
  }

  if (!adFree.loaded) {
    return (
      <section
        id="ad-free"
        ref={sectionRef}
        className="panel account-settings-ad-free"
        aria-labelledby="ad-free-heading"
      >
        <div className="ad-free-head">
          <div>
            <p className="eyebrow">Subscription</p>
            <h2 id="ad-free-heading" className="ad-free-heading">
              Ad-free
            </h2>
          </div>
        </div>
        <p className="ad-free-copy">Loading your ad-free plan...</p>
      </section>
    );
  }

  const statusMessages = (
    <>
      {error ? (
        <p className="account-settings-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="account-settings-saved" role="status">
          {notice}
        </p>
      ) : null}
    </>
  );

  if (adFree.isAdFree) {
    return (
      <section
        id="ad-free"
        ref={sectionRef}
        className="panel account-settings-ad-free"
        aria-labelledby="ad-free-heading"
        tabIndex={-1}
      >
        <div className="ad-free-head">
          <div>
            <p className="eyebrow">Subscription</p>
            <h2 id="ad-free-heading" className="ad-free-heading">
              Ad-free
            </h2>
            <p className="ad-free-copy">{AD_FREE_DISCLOSURE}</p>
          </div>
          <span
            className={`ad-free-status-pill${canceled ? " is-canceled" : ""}`}
          >
            {canceled ? "Canceled" : "Active"}
          </span>
        </div>

        <div className="ad-free-active">
          <span className="ad-free-active-mark" aria-hidden="true">
            ✓
          </span>
          <div>
            <h3>
              {canceled
                ? `Ad-free is on until ${endDate || "the end of this week"}`
                : "Ad-free is on"}
            </h3>
            <p>
              {canceled
                ? `You canceled your subscription. You still get ad-free through ${endDate || "the end of this week"}, then ads return. Your plan will not renew.`
                : `Your plan is paid through ${endDate || "the end of this week"}. Banner and sidebar ads are hidden across Nativ.`}
            </p>
          </div>
        </div>

        <label className="ad-free-toggle" htmlFor="ad-free-sponsored-discovery">
          <input
            id="ad-free-sponsored-discovery"
            type="checkbox"
            checked={adFree.showSponsoredDiscovery}
            aria-describedby="ad-free-sponsored-discovery-hint"
            onChange={handleDiscoveryChange}
          />
          <span>
            <strong>Still show sponsored posts in Discovery</strong>
            <small id="ad-free-sponsored-discovery-hint">
              Opt in to see sponsored posts from brands in your Discovery feed.
              Banner and sidebar ads stay off.
            </small>
          </span>
        </label>

        {statusMessages}

        {!canceled ? (
          <div className="account-settings-actions">
            <button className="ad-free-cancel" type="button" onClick={handleCancel}>
              Cancel subscription
            </button>
            <p className="ad-free-cancel-hint">
              If you cancel, your ad-free plan stays on through{" "}
              {endDate || "the end of this week"}.
            </p>
          </div>
        ) : null}
        <p className="ad-free-note">{AD_FREE_DEMO_NOTE}</p>
      </section>
    );
  }

  const endedMessage = subscription
    ? subscription.canceledAt
      ? `Your canceled ad-free plan ended on ${endDate || "its end date"}. Ads are showing again.`
      : `Your ad-free week ended on ${endDate || "its end date"}. Ads are showing again.`
    : "";

  return (
    <>
      <section
        id="ad-free"
        ref={sectionRef}
        className="panel account-settings-ad-free"
        aria-labelledby="ad-free-heading"
        tabIndex={-1}
      >
        <div className="ad-free-head">
          <div>
            <p className="eyebrow">Subscription</p>
            <h2 id="ad-free-heading" className="ad-free-heading">
              Ad-free
            </h2>
            <p className="ad-free-copy">{AD_FREE_DISCLOSURE}</p>
          </div>
        </div>

        {endedMessage ? <p className="ad-free-ended">{endedMessage}</p> : null}

        <div className="ad-free-price-box">
          <div className="ad-free-price">
            <strong>{AD_FREE_PRICE_LABEL}</strong>
            <span>per week</span>
          </div>
          <ul className="ad-free-benefits">
            <li>No top banner or sidebar ads on any page.</li>
            <li>No sponsored posts in Discovery unless you opt in.</li>
            <li>Cancel any time; ad-free stays on through the week you paid.</li>
          </ul>
        </div>

        {statusMessages}

        <div className="account-settings-actions">
          <button
            className="primary-action ad-free-subscribe"
            type="button"
            onClick={() => {
              setError("");
              setNotice("");
              setCheckoutOpen(true);
            }}
          >
            {subscription ? "Subscribe again" : "Go ad-free"} — {AD_FREE_PRICE_LABEL} per week
          </button>
        </div>
        <p className="ad-free-note">{AD_FREE_DEMO_NOTE}</p>
      </section>

      {checkoutOpen ? (
        <AdFreeCheckoutDialog
          onClose={() => setCheckoutOpen(false)}
          onPay={handlePayment}
        />
      ) : null}
    </>
  );
}
