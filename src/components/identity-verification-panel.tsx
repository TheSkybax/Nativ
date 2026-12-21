"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { VerifiedSeal } from "@/components/verified-seal";
import {
  GOVERNMENT_ID_IMAGE_TYPES,
  GOVERNMENT_ID_TYPES,
  getGovernmentIdImageFileError,
  getGovernmentIdImageSizeError,
  getGovernmentIdTypeLabel,
  validateIdentityVerificationDraft,
  verifyIdentity,
  type GovernmentIdType,
  type IdentityVerificationDraft,
  type IdentityVerificationErrors
} from "@/lib/identity-verification";
import { getVerificationBadgeTitle, getVerificationIssuedLabel } from "@/lib/verification";

type IdPhoto = {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
};

const verifiedDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric"
});

function formatVerifiedDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : verifiedDateFormatter.format(date);
}

function removeError(
  current: IdentityVerificationErrors,
  field: keyof IdentityVerificationErrors
) {
  if (!current[field]) {
    return current;
  }
  const next = { ...current };
  delete next[field];
  return next;
}

function loadImageDimensions(src: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      resolve({
        width: image.naturalWidth || image.width,
        height: image.naturalHeight || image.height
      });
    };
    image.onerror = () => reject(new Error("The image could not be loaded."));
    image.src = src;
  });
}

export function IdentityVerificationPanel() {
  const { user, verificationRecord, refreshUser } = useAuth();
  const userId = user?.id ?? null;
  const userVerified = Boolean(user?.verified);
  const [started, setStarted] = useState(false);
  const [justVerified, setJustVerified] = useState(false);
  const [photo, setPhoto] = useState<IdPhoto | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [idType, setIdType] = useState<GovernmentIdType | "">("");
  const [idNumber, setIdNumber] = useState("");
  const [legalFirstName, setLegalFirstName] = useState("");
  const [legalLastName, setLegalLastName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [errors, setErrors] = useState<IdentityVerificationErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const idTypeRef = useRef<HTMLSelectElement | null>(null);
  const idNumberRef = useRef<HTMLInputElement | null>(null);
  const firstNameRef = useRef<HTMLInputElement | null>(null);
  const lastNameRef = useRef<HTMLInputElement | null>(null);
  const confirmRef = useRef<HTMLInputElement | null>(null);
  const startButtonRef = useRef<HTMLButtonElement | null>(null);
  const formHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const verifiedHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const photoLoadIdRef = useRef(0);
  const restoreStartFocusRef = useRef(false);
  const pendingFocusRef = useRef<"idNumber" | null>(null);
  const submittingRef = useRef(false);

  // Keep the photo preview in memory only, and release it when the photo
  // changes, is removed, or verification finishes.
  useEffect(() => {
    const previewUrl = photo?.previewUrl;
    if (!previewUrl) {
      return;
    }
    return () => URL.revokeObjectURL(previewUrl);
  }, [photo?.previewUrl]);

  useEffect(
    () => () => {
      photoLoadIdRef.current += 1;
    },
    []
  );

  useEffect(() => {
    if (submitting || pendingFocusRef.current !== "idNumber") {
      return;
    }
    pendingFocusRef.current = null;
    idNumberRef.current?.focus();
  }, [submitting]);

  useEffect(() => {
    if (started) {
      formHeadingRef.current?.focus();
    }
  }, [started]);

  useEffect(() => {
    if (!started && restoreStartFocusRef.current) {
      restoreStartFocusRef.current = false;
      if (userId && !userVerified) {
        startButtonRef.current?.focus();
      }
    }
  }, [started, userId, userVerified]);

  useEffect(() => {
    if (justVerified && userId && userVerified) {
      verifiedHeadingRef.current?.focus();
    }
  }, [justVerified, userId, userVerified]);

  function clearPhoto() {
    photoLoadIdRef.current += 1;
    setPhoto(null);
    setPhotoLoading(false);
    setPhotoError("");
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  }

  function clearFieldError(field: keyof IdentityVerificationErrors) {
    setErrors((current) => removeError(current, field));
    setFormError("");
  }

  function resetForm() {
    clearPhoto();
    setIdType("");
    setIdNumber("");
    setLegalFirstName("");
    setLegalLastName("");
    setConfirmed(false);
    setAttempted(false);
    setErrors({});
    setFormError("");
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    const loadId = ++photoLoadIdRef.current;
    setPhoto(null);
    setPhotoError("");
    setPhotoLoading(true);

    const fileError = getGovernmentIdImageFileError(file);
    if (fileError) {
      setPhotoError(fileError);
      setPhotoLoading(false);
      input.value = "";
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    void loadImageDimensions(previewUrl)
      .then(({ width, height }) => {
        if (loadId !== photoLoadIdRef.current) {
          URL.revokeObjectURL(previewUrl);
          return;
        }

        const sizeError = getGovernmentIdImageSizeError(width, height);
        if (sizeError) {
          URL.revokeObjectURL(previewUrl);
          setPhotoError(sizeError);
          setPhotoLoading(false);
          input.value = "";
          return;
        }

        setPhoto({ file, previewUrl, width, height });
        setPhotoLoading(false);
        setErrors((current) => removeError(current, "photo"));
      })
      .catch(() => {
        URL.revokeObjectURL(previewUrl);
        if (loadId !== photoLoadIdRef.current) {
          return;
        }
        setPhotoError("That photo could not be opened. Choose a clear JPG, PNG, or WebP photo.");
        setPhotoLoading(false);
        input.value = "";
      });
  }

  function startVerification() {
    setStarted(true);
    setAttempted(false);
    setErrors({});
    setFormError("");
  }

  function cancelVerification() {
    resetForm();
    restoreStartFocusRef.current = true;
    setStarted(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || !user) {
      return;
    }

    setAttempted(true);
    setFormError("");

    const draft: IdentityVerificationDraft = {
      hasPhoto: Boolean(photo),
      idType,
      idNumber,
      legalFirstName,
      legalLastName,
      confirmed
    };
    const nextErrors = validateIdentityVerificationDraft(draft);
    if (photoLoading) {
      nextErrors.photo = "Wait for the photo to finish loading.";
    } else if (photoError) {
      nextErrors.photo = photoError;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.photo) {
        photoInputRef.current?.focus();
      } else if (nextErrors.idType) {
        idTypeRef.current?.focus();
      } else if (nextErrors.idNumber) {
        idNumberRef.current?.focus();
      } else if (nextErrors.legalFirstName) {
        firstNameRef.current?.focus();
      } else if (nextErrors.legalLastName) {
        lastNameRef.current?.focus();
      } else if (nextErrors.confirmed) {
        confirmRef.current?.focus();
      }
      return;
    }

    if (!idType) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await verifyIdentity({
        accountId: user.id,
        idType,
        idNumber,
        legalFirstName,
        legalLastName
      });

      if (!result.ok) {
        if (result.reason === "duplicate") {
          setErrors({
            idNumber: "This ID number is already linked to another verified account."
          });
          // The fields are disabled while submitting, so focus once they re-enable.
          pendingFocusRef.current = "idNumber";
        } else {
          setFormError("Verification could not be saved in this browser. Try again.");
        }
        return;
      }

      // The photo and raw ID number are cleared as soon as verification ends.
      resetForm();
      setJustVerified(true);
      setStarted(false);
      refreshUser();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Verification could not be completed. Try again."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!user) {
    return null;
  }

  const badgeTitle = getVerificationBadgeTitle(user.verificationType ?? "standard");
  const recordDate = verificationRecord
    ? formatVerifiedDate(verificationRecord.verifiedAt)
    : "";
  const demoDate = getVerificationIssuedLabel(user.id);
  const photoDescribedBy =
    photoError || (attempted && errors.photo)
      ? "id-verify-photo-hint id-verify-photo-error"
      : "id-verify-photo-hint";
  const photoMessage = photoError || (attempted ? errors.photo : undefined);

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
                Your identity is verified. Your ID photo was deleted and not stored.
              </p>
            ) : null}
            <dl className="id-verify-facts">
              <div>
                <dt>Verified with</dt>
                <dd>{getGovernmentIdTypeLabel(verificationRecord.idType)}</dd>
              </div>
              <div>
                <dt>Verified on</dt>
                <dd>{recordDate}</dd>
              </div>
              <div>
                <dt>ID photo</dt>
                <dd>Deleted after verification; not stored</dd>
              </div>
              <div>
                <dt>ID number</dt>
                <dd>Kept only as an encrypted hash for future verification</dd>
              </div>
            </dl>
            <p className="id-verify-note">
              Your public name uses your legal name and is locked. You can
              choose to show your full last name or only a last initial in the
              name settings above.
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
            Get the blue {getVerificationBadgeTitle("standard")} badge by
            confirming your identity with a government ID.
          </p>
        </div>
        <VerifiedSeal className="id-verify-head-seal" variant="standard" />
      </div>

      {!started ? (
        <>
          <ul className="id-verify-points">
            <li>
              <strong>Clear government ID photo</strong>
              <span>Submit a clear, unedited photo of your own government ID.</span>
            </li>
            <li>
              <strong>Photo deleted</strong>
              <span>We do not store the photo after verification.</span>
            </li>
            <li>
              <strong>Encrypted ID hash</strong>
              <span>
                We keep only an encrypted hash of your ID number for future
                verification.
              </span>
            </li>
          </ul>
          <p className="id-verify-note">
            Your public name will change to your legal first and last name and
            will be locked, as with other blue Verified accounts. You can
            choose to show only your last initial after verification.
          </p>
          <div className="id-verify-start-row">
            <button
              ref={startButtonRef}
              className="primary-action id-verify-start"
              type="button"
              onClick={startVerification}
            >
              Start verification
            </button>
          </div>
          <p className="id-verify-prototype">
            Demo: this verification runs in your browser and saves its result
            only in this browser. The photo is not reviewed by a person, and
            your photo and ID number are not uploaded to a server.
          </p>
        </>
      ) : (
        <form
          className="id-verify-form"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={submitting || undefined}
        >
          <div className="id-verify-form-intro">
            <h3 ref={formHeadingRef} tabIndex={-1} className="id-verify-form-heading">
              Verify with a government ID
            </h3>
            <p className="id-verify-note">
              Enter the details exactly as they appear on your ID. Your legal
              name will become your public name.
            </p>
          </div>

          <div className="id-verify-photo">
            <span className="id-verify-label" id="id-verify-photo-label">
              Photo of your government ID
            </span>
            <p className="account-settings-hint" id="id-verify-photo-hint">
              Show all four corners in good light without glare. Choose a JPG,
              PNG, or WebP up to 12 MB and at least 640 × 400 pixels.
            </p>
            <input
              ref={photoInputRef}
              id="government-id-photo"
              className="sr-only id-verify-file-input"
              type="file"
              accept={GOVERNMENT_ID_IMAGE_TYPES.join(",")}
              aria-labelledby="id-verify-photo-label"
              aria-describedby={photoDescribedBy}
              disabled={submitting}
              onChange={handlePhotoChange}
            />
            <div className="id-verify-photo-actions">
              <label
                className={`id-verify-upload-button${submitting ? " is-disabled" : ""}`}
                htmlFor="government-id-photo"
                aria-disabled={submitting || undefined}
              >
                {photo ? "Replace photo" : photoLoading ? "Checking photo…" : "Choose photo"}
              </label>
              {photo ? (
                <button
                  className="id-verify-remove-button"
                  type="button"
                  disabled={submitting}
                  onClick={clearPhoto}
                >
                  Remove photo
                </button>
              ) : null}
            </div>
            {photo ? (
              <figure className="id-verify-preview">
                {/* The preview uses a temporary blob URL that is revoked on clear or submit. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.previewUrl}
                  alt="Preview of your government ID"
                />
                <figcaption className="id-verify-preview-caption">
                  {photo.file.name} · {photo.width} × {photo.height} px
                </figcaption>
              </figure>
            ) : null}
            {photoMessage ? (
              <p
                className="account-settings-error"
                id="id-verify-photo-error"
                role="alert"
              >
                {photoMessage}
              </p>
            ) : null}
          </div>

          <div className="id-verify-fields">
            <label className="account-settings-field" htmlFor="id-verify-id-type">
              Type of government ID
              <select
                ref={idTypeRef}
                id="id-verify-id-type"
                name="idType"
                value={idType}
                disabled={submitting}
                aria-invalid={Boolean(attempted && errors.idType)}
                aria-describedby={
                  attempted && errors.idType ? "id-verify-id-type-error" : undefined
                }
                onChange={(event) => {
                  setIdType(event.target.value as GovernmentIdType | "");
                  clearFieldError("idType");
                }}
              >
                <option value="">Select ID type</option>
                {GOVERNMENT_ID_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              {attempted && errors.idType ? (
                <span className="account-settings-error" id="id-verify-id-type-error">
                  {errors.idType}
                </span>
              ) : null}
            </label>

            <label className="account-settings-field" htmlFor="id-verify-id-number">
              Government ID number
              <input
                ref={idNumberRef}
                id="id-verify-id-number"
                name="idNumber"
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={60}
                placeholder="Number shown on your ID"
                value={idNumber}
                disabled={submitting}
                aria-invalid={Boolean(attempted && errors.idNumber)}
                aria-describedby={
                  attempted && errors.idNumber
                    ? "id-verify-id-number-hint id-verify-id-number-error"
                    : "id-verify-id-number-hint"
                }
                onChange={(event) => {
                  setIdNumber(event.target.value);
                  clearFieldError("idNumber");
                }}
              />
              <span className="account-settings-hint" id="id-verify-id-number-hint">
                Spaces and hyphens are ignored. The number is not stored.
              </span>
              {attempted && errors.idNumber ? (
                <span className="account-settings-error" id="id-verify-id-number-error">
                  {errors.idNumber}
                </span>
              ) : null}
            </label>

            <label className="account-settings-field" htmlFor="id-verify-legal-first">
              Legal first name
              <input
                ref={firstNameRef}
                id="id-verify-legal-first"
                name="legalFirstName"
                type="text"
                autoComplete="given-name"
                maxLength={40}
                placeholder="First name on your ID"
                value={legalFirstName}
                disabled={submitting}
                aria-invalid={Boolean(attempted && errors.legalFirstName)}
                aria-describedby={
                  attempted && errors.legalFirstName
                    ? "id-verify-legal-first-error"
                    : undefined
                }
                onChange={(event) => {
                  setLegalFirstName(event.target.value);
                  clearFieldError("legalFirstName");
                }}
              />
              {attempted && errors.legalFirstName ? (
                <span className="account-settings-error" id="id-verify-legal-first-error">
                  {errors.legalFirstName}
                </span>
              ) : null}
            </label>

            <label className="account-settings-field" htmlFor="id-verify-legal-last">
              Legal last name
              <input
                ref={lastNameRef}
                id="id-verify-legal-last"
                name="legalLastName"
                type="text"
                autoComplete="family-name"
                maxLength={40}
                placeholder="Last name on your ID"
                value={legalLastName}
                disabled={submitting}
                aria-invalid={Boolean(attempted && errors.legalLastName)}
                aria-describedby={
                  attempted && errors.legalLastName
                    ? "id-verify-legal-last-error"
                    : undefined
                }
                onChange={(event) => {
                  setLegalLastName(event.target.value);
                  clearFieldError("legalLastName");
                }}
              />
              {attempted && errors.legalLastName ? (
                <span className="account-settings-error" id="id-verify-legal-last-error">
                  {errors.legalLastName}
                </span>
              ) : null}
            </label>
          </div>

          <div className="id-verify-confirm-wrap">
            <label className="id-verify-confirm" htmlFor="id-verify-confirm">
              <input
                ref={confirmRef}
                id="id-verify-confirm"
                name="confirm"
                type="checkbox"
                checked={confirmed}
                disabled={submitting}
                aria-invalid={Boolean(attempted && errors.confirmed)}
                aria-describedby={
                  attempted && errors.confirmed ? "id-verify-confirm-error" : undefined
                }
                onChange={(event) => {
                  setConfirmed(event.target.checked);
                  clearFieldError("confirmed");
                }}
              />
              <span>
                I confirm this is a clear, unedited photo of my own government
                ID, and the name and ID number belong to me.
              </span>
            </label>
            {attempted && errors.confirmed ? (
              <p
                className="account-settings-error"
                id="id-verify-confirm-error"
                role="alert"
              >
                {errors.confirmed}
              </p>
            ) : null}
          </div>

          {formError ? (
            <p className="account-settings-error" role="alert">
              {formError}
            </p>
          ) : null}
          {attempted && Object.values(errors).some(Boolean) ? (
            <p className="account-settings-error" role="alert">
              Check the highlighted fields and try again.
            </p>
          ) : null}

          <div className="account-settings-actions id-verify-actions">
            <button
              className="primary-action"
              type="submit"
              disabled={submitting || photoLoading}
            >
              {submitting ? "Verifying…" : "Submit for verification"}
            </button>
            <button
              className="id-verify-cancel"
              type="button"
              disabled={submitting}
              onClick={cancelVerification}
            >
              Cancel
            </button>
          </div>
          <p className="id-verify-prototype">
            Your photo is used only for this check and is deleted when
            verification finishes. This demo runs in your browser, does not
            upload or review your photo or ID number, and saves the result only
            in this browser.
          </p>
        </form>
      )}
    </section>
  );
}
