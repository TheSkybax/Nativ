"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  DEMO_VERIFIED_NAME_DEFAULT,
  IDENTITY_VENDOR_ID,
  completeDemoKycCheck
} from "@/lib/identity-vendor";
import {
  formatIdentityVerificationFee,
  isIdentityPaymentReceipt,
  isValidVerifiedName,
  normalizeVerifiedName,
  verifyIdentity,
  type IdentityVerificationPayment
} from "@/lib/identity-verification";

const NAME_ERROR =
  "Enter a first and last name with letters, spaces, hyphens, or apostrophes.";

/**
 * Stand-in for the identity vendor's hosted KYC window. It opens only after a
 * paid checkout, collects no ID number or document in this demo, and returns
 * only the vendor-style `verified_name` and deduplication fingerprint to the
 * app. Production would load the vendor's own modal here.
 */
export function IdentityKycDialog({
  accountId,
  payment,
  onClose,
  onVerified
}: {
  accountId: string;
  payment: IdentityVerificationPayment;
  onClose: () => void;
  onVerified: () => void;
}) {
  const [verifiedName, setVerifiedName] = useState(DEMO_VERIFIED_NAME_DEFAULT);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const onCloseRef = useRef(onClose);
  const onVerifiedRef = useRef(onVerified);
  const paymentValid = isIdentityPaymentReceipt(payment, accountId);

  useEffect(() => {
    onCloseRef.current = onClose;
    onVerifiedRef.current = onVerified;
  }, [onClose, onVerified]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const releaseDialog = useCallback(() => {
    if (submittingRef.current) {
      return;
    }
    // Remove inert before the parent returns focus to the resume button.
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
    nameInputRef.current?.focus();
    nameInputRef.current?.select();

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
          "button:not([disabled]), input:not([disabled]), [href], [tabindex='0']"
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    setFormError("");
    if (!paymentValid) {
      setFormError("A successful $3 payment is required before the identity check can start.");
      return;
    }

    const normalizedName = normalizeVerifiedName(verifiedName);
    if (!isValidVerifiedName(normalizedName)) {
      setNameError(NAME_ERROR);
      nameInputRef.current?.focus();
      return;
    }

    setNameError("");
    submittingRef.current = true;
    setSubmitting(true);
    setStatus("Running the demo partner check…");
    try {
      const kycResult = await completeDemoKycCheck({
        accountId,
        payment,
        verifiedName: normalizedName
      });
      if (!mountedRef.current) {
        return;
      }
      if (!kycResult.ok) {
        if (kycResult.reason === "invalid-name") {
          setNameError(NAME_ERROR);
          nameInputRef.current?.focus();
        } else if (kycResult.reason === "payment-required") {
          setFormError("Your payment could not be confirmed. Return to checkout and try again.");
        } else {
          setFormError("The verification partner could not finish the check. Try again.");
        }
        return;
      }

      setStatus("Saving your verified name and one-way fingerprint…");
      const verification = await verifyIdentity({
        accountId,
        payment,
        vendorResult: kycResult.result,
        vendor: IDENTITY_VENDOR_ID
      });
      if (!mountedRef.current) {
        return;
      }
      if (!verification.ok) {
        if (verification.reason === "duplicate") {
          setFormError(
            "This identity is already linked to another Nativ account. It cannot be used to verify a new account. For this demo, enter a different sample name to try another identity."
          );
        } else if (verification.reason === "payment-required") {
          setFormError("Your payment could not be confirmed. Return to checkout and try again.");
        } else if (verification.reason === "already-verified") {
          setFormError("This account is already verified. Refresh the page to see it.");
        } else {
          setFormError(
            "The partner finished the check, but this browser could not save the result. Try again."
          );
        }
        return;
      }

      onVerifiedRef.current();
    } catch {
      if (mountedRef.current) {
        setFormError("The identity check could not be completed. Try again.");
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
        setStatus("");
      }
    }
  }

  return createPortal(
    <div className="id-verify-kyc-dialog" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="id-verify-kyc-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="id-verify-kyc-head">
          <div>
            <p className="eyebrow">Verification partner · Demo</p>
            <h2 id={titleId}>Verify your identity</h2>
          </div>
          <button
            className="id-verify-kyc-close"
            type="button"
            aria-label="Close identity check"
            disabled={submitting}
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <form className="id-verify-kyc-form" onSubmit={handleSubmit} noValidate>
          <div className="id-verify-kyc-body">
            <p className="id-verify-kyc-copy" id={descriptionId}>
              This window stands in for our verification partner&apos;s secure identity
              check. In production, the partner collects your government ID and selfie
              directly. Nativ never receives or stores them.
            </p>

            <div className="id-verify-kyc-paid">
              <span className="id-verify-kyc-paid-mark" aria-hidden="true">
                ✓
              </span>
              <div>
                <strong>{formatIdentityVerificationFee(payment)} paid</strong>
                <span>Payment received. You will not be charged again for this check.</span>
              </div>
            </div>

            <ol className="id-verify-kyc-steps" aria-label="How the identity check works">
              <li>
                <span className="id-verify-kyc-step-number" aria-hidden="true">1</span>
                <div>
                  <strong>Government ID</strong>
                  <span>The partner takes a photo of your ID in its own secure window.</span>
                </div>
              </li>
              <li>
                <span className="id-verify-kyc-step-number" aria-hidden="true">2</span>
                <div>
                  <strong>Selfie and match</strong>
                  <span>The partner compares your selfie with your ID.</span>
                </div>
              </li>
              <li>
                <span className="id-verify-kyc-step-number" aria-hidden="true">3</span>
                <div>
                  <strong>Verified result</strong>
                  <span>
                    The partner sends Nativ only your verified name and a one-way
                    deduplication fingerprint.
                  </span>
                </div>
              </li>
            </ol>

            <div className="id-verify-kyc-demo">
              <p className="id-verify-kyc-demo-label">Demo partner result</p>
              <label className="id-verify-kyc-field" htmlFor="id-verify-demo-name">
                Verified name from partner (demo)
                <input
                  ref={nameInputRef}
                  id="id-verify-demo-name"
                  name="verifiedName"
                  type="text"
                  autoComplete="off"
                  maxLength={80}
                  value={verifiedName}
                  disabled={submitting}
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={
                    nameError
                      ? "id-verify-demo-name-hint id-verify-demo-name-error"
                      : "id-verify-demo-name-hint"
                  }
                  onChange={(event) => {
                    setVerifiedName(event.target.value);
                    setNameError("");
                    setFormError("");
                  }}
                />
              </label>
              <p className="account-settings-hint" id="id-verify-demo-name-hint">
                In production, the partner returns verified_name from the ID it checks.
                This demo uses the name as the sample identity, so the same name returns
                the same fingerprint on every account and locks your display name to it.
              </p>
              {nameError ? (
                <p
                  className="account-settings-error"
                  id="id-verify-demo-name-error"
                  role="alert"
                >
                  {nameError}
                </p>
              ) : null}
              <p className="id-verify-kyc-demo-note">
                The demo partner derives a one-way fingerprint from that sample identity.
                In production, the partner derives it from the ID document instead. One
                fingerprint can verify only one Nativ account.
              </p>
            </div>

            {!paymentValid ? (
              <p className="account-settings-error" role="alert">
                A successful $3 payment is required before the identity check can start.
              </p>
            ) : null}
            {status ? (
              <p className="id-verify-kyc-status" role="status">
                {status}
              </p>
            ) : null}
            {formError ? (
              <p className="account-settings-error" role="alert">
                {formError}
              </p>
            ) : null}
          </div>

          <div className="id-verify-kyc-actions">
            <p className="id-verify-kyc-keep">
              You can close this window and finish later. Your payment stays with this
              account.
            </p>
            <div className="id-verify-kyc-buttons">
              <button
                className="id-verify-kyc-secondary"
                type="button"
                disabled={submitting}
                onClick={releaseDialog}
              >
                Finish later
              </button>
              <button
                className="primary-action id-verify-kyc-primary"
                type="submit"
                disabled={submitting || !paymentValid}
              >
                {submitting ? "Checking identity…" : "Run demo check"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
