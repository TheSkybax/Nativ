"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { VerifiedSeal } from "@/components/verified-seal";
import { IdentityKycDialog } from "./identity-kyc-dialog";
import { payIdentityVerificationFee } from "@/lib/identity-vendor";
import {
  IDENTITY_ONE_STRIKE_CHECKBOX_COPY,
  IDENTITY_ONE_STRIKE_RULE_COPY,
  IDENTITY_VERIFICATION_FEE_DISCLOSURE,
  clearPendingIdentityPayment,
  formatIdentityVerificationFee,
  isIdentityPaymentReceipt,
  readPendingIdentityPayment,
  writePendingIdentityPayment,
  type IdentityVerificationPayment
} from "@/lib/identity-verification";
import { getVerificationBadgeTitle, getVerificationIssuedLabel } from "@/lib/verification";

const verifiedDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric"
});

function formatVerifiedDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : verifiedDateFormatter.format(date);
}

export function IdentityVerificationPanel() {
  const { user, verificationRecord, refreshUser } = useAuth();
  const userId = user?.id ?? null;
  const userVerified = Boolean(user?.verified);
  const [view, setView] = useState<"overview" | "checkout">("overview");
  const [justVerified, setJustVerified] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [ruleError, setRuleError] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [paying, setPaying] = useState(false);
  const [pendingPayment, setPendingPayment] = useState<IdentityVerificationPayment | null>(null);
  const [kycOpen, setKycOpen] = useState(false);

  const startButtonRef = useRef<HTMLButtonElement | null>(null);
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);
  const checkoutHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const verifiedHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const ruleCheckboxRef = useRef<HTMLInputElement | null>(null);
  const payingRef = useRef(false);
  const mountedRef = useRef(true);
  const restoreStartFocusRef = useRef(false);
  const resumeAfterKycRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // A paid check can be resumed without paying again. A verified account no
  // longer needs a pending payment, even if another tab finished the check.
  useEffect(() => {
    if (!userId) {
      setPendingPayment(null);
      setKycOpen(false);
      return;
    }
    if (userVerified) {
      clearPendingIdentityPayment(userId);
      setPendingPayment(null);
      setKycOpen(false);
      return;
    }
    setPendingPayment(readPendingIdentityPayment(userId));
  }, [userId, userVerified]);

  useEffect(() => {
    if (view === "checkout") {
      checkoutHeadingRef.current?.focus();
    } else if (restoreStartFocusRef.current) {
      restoreStartFocusRef.current = false;
      if (userId && !userVerified && !pendingPayment) {
        startButtonRef.current?.focus();
      }
    }
  }, [view, pendingPayment, userId, userVerified]);

  useEffect(() => {
    if (justVerified && userId && userVerified) {
      verifiedHeadingRef.current?.focus();
    }
  }, [justVerified, userId, userVerified]);

  useEffect(() => {
    if (!kycOpen && resumeAfterKycRef.current) {
      resumeAfterKycRef.current = false;
      if (pendingPayment && !userVerified) {
        continueButtonRef.current?.focus();
      }
    }
  }, [kycOpen, pendingPayment, userVerified]);

  if (!user) {
    return null;
  }

  const badgeTitle = getVerificationBadgeTitle(user.verificationType ?? "standard");
  const recordDate = verificationRecord
    ? formatVerifiedDate(verificationRecord.verifiedAt)
    : "";
  const demoDate = getVerificationIssuedLabel(user.id);

  function startVerification() {
    setAcknowledged(false);
    setRuleError(false);
    setCheckoutError("");
    setView("checkout");
  }

  function backToOverview() {
    setAcknowledged(false);
    setRuleError(false);
    setCheckoutError("");
    restoreStartFocusRef.current = true;
    setView("overview");
  }

  function handleKycClose() {
    resumeAfterKycRef.current = true;
    setKycOpen(false);
  }

  function handleVerified() {
    if (!user) {
      return;
    }
    clearPendingIdentityPayment(user.id);
    setPendingPayment(null);
    setKycOpen(false);
    setView("overview");
    setJustVerified(true);
    refreshUser();
  }

  async function handlePay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (payingRef.current || !user) {
      return;
    }

    setCheckoutError("");
    if (!acknowledged) {
      setRuleError(true);
      ruleCheckboxRef.current?.focus();
      return;
    }

    setRuleError(false);
    payingRef.current = true;
    setPaying(true);
    try {
      const result = await payIdentityVerificationFee({
        accountId: user.id,
        oneStrikeAccepted: acknowledged
      });
      if (!mountedRef.current) {
        return;
      }
      if (!result.ok) {
        if (result.reason === "rule-not-accepted") {
          setRuleError(true);
          ruleCheckboxRef.current?.focus();
        } else {
          setCheckoutError("Payment could not be completed. No charge was made. Try again.");
        }
        return;
      }

      if (!writePendingIdentityPayment(result.receipt)) {
        if (mountedRef.current) {
          setCheckoutError(
            "The payment receipt could not be saved in this browser. Check your browser storage and try again."
          );
        }
        return;
      }
      setPendingPayment(result.receipt);
      setAcknowledged(false);
      setView("overview");
      // The vendor modal opens only after the payment succeeds.
      setKycOpen(true);
    } catch {
      if (mountedRef.current) {
        setCheckoutError("Payment could not be completed. No charge was made. Try again.");
      }
    } finally {
      payingRef.current = false;
      if (mountedRef.current) {
        setPaying(false);
      }
    }
  }

  if (user.verified) {
    return (
      <section
        className="panel account-settings-verification"
        aria-labelledby="identity-verification-heading"
      >
        <div className="id-verify-head">
          <div>
            <p className="eyebrow">Verification</p>
            <h2
              id="identity-verification-heading"
              ref={verifiedHeadingRef}
              tabIndex={-1}
              className="id-verify-heading"
            >
              Identity verified
            </h2>
            <p className="id-verify-copy">
              This account has the <strong>{badgeTitle}</strong> badge.
            </p>
          </div>
          <VerifiedSeal
            className="id-verify-head-seal"
            variant={user.verificationType ?? "standard"}
            userId={user.id}
          />
        </div>

        {verificationRecord ? (
          <>
            {justVerified ? (
              <p className="account-settings-saved" role="status">
                Your identity is verified. Your display name is locked to the name
                returned by the verification partner.
              </p>
            ) : null}
            <dl className="id-verify-facts">
              <div>
                <dt>Verified name</dt>
                <dd>{verificationRecord.verifiedName}</dd>
              </div>
              <div>
                <dt>Verified on</dt>
                <dd>{recordDate}</dd>
              </div>
              <div>
                <dt>One-time fee</dt>
                <dd>{formatIdentityVerificationFee(verificationRecord.payment)} paid</dd>
              </div>
              <div>
                <dt>ID documents</dt>
                <dd>Handled by the partner; Nativ does not receive or store them</dd>
              </div>
            </dl>
            <p className="id-verify-note">
              Your public name is locked to your verified legal name. You can
              choose to show your full last name or only a last initial in the
              name settings above.
            </p>
            <p className="id-verify-prototype">
              Nativ saved only your verified name, a one-way deduplication
              fingerprint from the partner, and the payment receipt. Your ID
              photo, selfie, and ID number were never received or stored here.
            </p>
          </>
        ) : (
          <p className="id-verify-note">
            {user.verificationType === "creator"
              ? "This demo account already has the Verified Creator badge, so it does not need an ID check."
              : user.verificationType === "founder"
                ? "This demo account already has the Founder badge."
                : demoDate
                  ? `This demo account already has the ${badgeTitle} badge, earned ${demoDate}.`
                  : `This account already has the ${badgeTitle} badge.`}
          </p>
        )}
      </section>
    );
  }

  return (
    <section
      className="panel account-settings-verification"
      aria-labelledby="identity-verification-heading"
    >
      <div className="id-verify-head">
        <div>
          <p className="eyebrow">Verification</p>
          <h2 id="identity-verification-heading" className="id-verify-heading">
            Identity verification
          </h2>
          <p className="id-verify-copy">
            Get the blue {getVerificationBadgeTitle("standard")} badge with a
            one-time $3 fee and a government ID check.
          </p>
        </div>
        <VerifiedSeal className="id-verify-head-seal" variant="standard" />
      </div>

      {pendingPayment ? (
        <>
          <div className="id-verify-paid">
            <span className="id-verify-paid-mark" aria-hidden="true">
              ✓
            </span>
            <div>
              <h3>Payment received</h3>
              <p>
                Your {formatIdentityVerificationFee(pendingPayment)} one-time fee
                is paid. You will not be charged again. Open the verification
                partner window to finish your identity check.
              </p>
            </div>
          </div>
          <div className="id-verify-start-row">
            <button
              ref={continueButtonRef}
              className="primary-action id-verify-start"
              type="button"
              onClick={() => setKycOpen(true)}
            >
              Continue identity check
            </button>
          </div>
          <p className="id-verify-prototype">
            Demo: payment and the partner check are simulated in this browser.
            No card was charged, and no ID document or ID number is collected.
          </p>
        </>
      ) : view === "overview" ? (
        <>
          <p className="id-verify-fee-copy">{IDENTITY_VERIFICATION_FEE_DISCLOSURE}</p>
          <ol className="id-verify-steps">
            <li>
              <span className="id-verify-step-number" aria-hidden="true">1</span>
              <div>
                <strong>Pay $3 once</strong>
                <span>
                  The one-time fee covers the third-party identity check and
                  helps prevent spam.
                </span>
              </div>
            </li>
            <li>
              <span className="id-verify-step-number" aria-hidden="true">2</span>
              <div>
                <strong>Verify with our partner</strong>
                <span>
                  After payment succeeds, the partner&apos;s secure window opens
                  only then to collect your government ID and selfie.
                </span>
              </div>
            </li>
            <li>
              <span className="id-verify-step-number" aria-hidden="true">3</span>
              <div>
                <strong>Your verified name, locked</strong>
                <span>
                  The partner sends only your verified name and a one-way
                  fingerprint. Your public name locks to your legal name.
                </span>
              </div>
            </li>
          </ol>
          <p className="id-verify-note">
            Your public name will change to the legal name returned by the
            verification partner and will be locked. You can choose to show
            only a last initial after verification.
          </p>
          <div className="id-verify-start-row">
            <button
              ref={startButtonRef}
              className="primary-action id-verify-start"
              type="button"
              onClick={startVerification}
            >
              Start verification — $3
            </button>
          </div>
          <p className="id-verify-prototype">
            Demo: checkout and the partner check are simulated in this browser.
            No card is charged, no real identity check runs, and no ID document
            or ID number is collected.
          </p>
        </>
      ) : (
        <form
          className="id-verify-form"
          onSubmit={handlePay}
          noValidate
          aria-busy={paying || undefined}
        >
          <div className="id-verify-form-intro">
            <h3 ref={checkoutHeadingRef} tabIndex={-1} className="id-verify-form-heading">
              Checkout
            </h3>
            <p className="id-verify-note">
              Review the one-time fee and the One-Strike rule before you pay.
            </p>
          </div>

          <div className="id-verify-order" aria-label="Order summary">
            <div className="id-verify-order-row">
              <span>Blue {getVerificationBadgeTitle("standard")} badge · identity check</span>
              <strong>{formatIdentityVerificationFee()}</strong>
            </div>
            <div className="id-verify-order-row id-verify-order-total">
              <span>Total due today</span>
              <strong>{formatIdentityVerificationFee()}</strong>
            </div>
            <p className="id-verify-order-note">One-time payment. Not a subscription.</p>
          </div>

          <p className="id-verify-fee-copy">{IDENTITY_VERIFICATION_FEE_DISCLOSURE}</p>

          <div className="id-verify-rule">
            <h4>The One-Strike rule</h4>
            <p>{IDENTITY_ONE_STRIKE_RULE_COPY}</p>
          </div>

          <div className="id-verify-confirm-wrap">
            <label className="id-verify-confirm" htmlFor="id-verify-one-strike">
              <input
                ref={ruleCheckboxRef}
                id="id-verify-one-strike"
                name="oneStrike"
                type="checkbox"
                checked={acknowledged}
                disabled={paying}
                aria-invalid={ruleError || undefined}
                aria-describedby={ruleError ? "id-verify-one-strike-error" : undefined}
                onChange={(event) => {
                  setAcknowledged(event.target.checked);
                  if (event.target.checked) {
                    setRuleError(false);
                  }
                  setCheckoutError("");
                }}
              />
              <span>{IDENTITY_ONE_STRIKE_CHECKBOX_COPY}</span>
            </label>
            {ruleError ? (
              <p
                className="account-settings-error"
                id="id-verify-one-strike-error"
                role="alert"
              >
                Confirm the One-Strike rule before you pay.
              </p>
            ) : null}
          </div>

          {checkoutError ? (
            <p className="account-settings-error" role="alert">
              {checkoutError}
            </p>
          ) : null}

          <div className="account-settings-actions id-verify-actions">
            <button
              className="primary-action"
              type="submit"
              disabled={!acknowledged || paying}
              aria-describedby={!acknowledged ? "id-verify-pay-hint" : undefined}
            >
              {paying ? "Processing payment…" : "Pay $3 and continue"}
            </button>
            <button
              className="id-verify-cancel"
              type="button"
              disabled={paying}
              onClick={backToOverview}
            >
              Back
            </button>
          </div>
          {!acknowledged ? (
            <p className="account-settings-hint" id="id-verify-pay-hint">
              Check the One-Strike rule box to enable payment.
            </p>
          ) : null}
          <p className="id-verify-prototype">
            Demo checkout: no card is requested or charged. After payment
            succeeds, the verification partner window opens. You can close it
            and finish later without paying again.
          </p>
        </form>
      )}

      {kycOpen &&
      pendingPayment &&
      !user.verified &&
      isIdentityPaymentReceipt(pendingPayment, user.id) ? (
        <IdentityKycDialog
          accountId={user.id}
          payment={pendingPayment}
          onClose={handleKycClose}
          onVerified={handleVerified}
        />
      ) : null}
    </section>
  );
}
