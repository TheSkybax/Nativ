"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { NativLogo } from "./nativ-logo";
import { ThemeToggle } from "./theme-toggle";
import { useSiteAccounts } from "./use-site-accounts";
import { useSiteModeration } from "./use-site-moderation";
import {
  BAN_APPEAL_MESSAGE_MAX_LENGTH,
  BAN_APPEAL_MESSAGE_MIN_LENGTH,
  clearBanAppealSignIn,
  getBanAppealForBan,
  readBanAppealSignIn,
  submitBanAppeal
} from "@/lib/ban-appeals";
import {
  buildSession,
  isValidEmail,
  normalizeEmail
} from "@/lib/auth-session";
import { getBanForAccount } from "@/lib/site-moderation";

const appealDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric"
});

function formatAppealDate(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return "";
  }
  return appealDateFormatter.format(new Date(time));
}

/** Standalone page for a banned account to send an appeal without signing in. */
export function BanAppealPage() {
  const { createdAccounts } = useSiteAccounts();
  const { bans, appeals } = useSiteModeration();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const draftEmail = readBanAppealSignIn();
    if (draftEmail) {
      setEmail(draftEmail);
    }
    setHydrated(true);
  }, []);

  const normalizedEmail = normalizeEmail(email);
  const emailValid = isValidEmail(normalizedEmail);
  const candidate = emailValid
    ? buildSession(normalizedEmail, createdAccounts[normalizedEmail] ?? null)
    : null;
  const accountBan = candidate
    ? getBanForAccount(bans, candidate.id)
    : null;
  const existingAppeal = accountBan
    ? getBanAppealForBan(appeals, accountBan.id)
    : null;
  const messageTooShort =
    message.trim().length < BAN_APPEAL_MESSAGE_MIN_LENGTH;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (existingAppeal) {
      return;
    }

    setAttempted(true);
    setError("");

    if (!emailValid || !candidate) {
      setError("Enter a valid email address.");
      return;
    }
    if (!accountBan) {
      return;
    }

    const result = submitBanAppeal(candidate.id, normalizedEmail, message);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setMessage("");
    setAttempted(false);
  }

  const bannedDate = accountBan ? formatAppealDate(accountBan.issuedAt) : "";
  const appealDate = existingAppeal
    ? formatAppealDate(existingAppeal.createdAt)
    : "";

  return (
    <div className="app-shell">
      <header className="topbar login-topbar">
        <Link className="brand-wrap" href="/discovery" aria-label="Nativ home">
          <NativLogo variant="primary" />
        </Link>
        <div className="header-user-controls login-topbar-actions">
          <ThemeToggle />
          <Link
            className="text-button login-back"
            href="/login?signin=1"
            onClick={() => clearBanAppealSignIn()}
          >
            ← Back to sign in
          </Link>
        </div>
      </header>

      <main className="ban-appeal-page">
        <section
          className="ban-appeal-card panel"
          aria-labelledby="ban-appeal-heading"
        >
          <p className="eyebrow">Account status</p>
          <h1 id="ban-appeal-heading">Ban appeal</h1>
          <p className="ban-appeal-intro">
            Banned accounts cannot sign in. Enter the email for a banned account
            to see the ban and send an appeal to the admins.
          </p>

          <form className="ban-appeal-form" onSubmit={handleSubmit} noValidate>
            {error ? (
              <p className="ban-appeal-error" role="alert">
                {error}
              </p>
            ) : null}

            <div className="ban-appeal-field">
              <label htmlFor="ban-appeal-email">Banned account email</label>
              <input
                id="ban-appeal-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                  setAttempted(false);
                }}
                aria-invalid={Boolean(attempted && !emailValid)}
                aria-describedby="ban-appeal-email-hint"
              />
              <span className="ban-appeal-hint" id="ban-appeal-email-hint">
                Use the email for the banned account. We use it to find the ban.
              </span>
            </div>

            {candidate && accountBan ? (
              <div className="ban-appeal-ban-box">
                <p className="eyebrow">Banned account</p>
                <strong>
                  {candidate.displayName}{" "}
                  <span>@{candidate.username}</span>
                </strong>
                <p className="ban-appeal-ban-reason">
                  Ban reason: {accountBan.reason || "No reason was given."}
                </p>
                <p>
                  Banned by {accountBan.issuedByName || "a Site Moderator"}
                  {bannedDate ? ` · ${bannedDate}` : ""}
                </p>
              </div>
            ) : null}

            {candidate && !accountBan ? (
              <div className="ban-appeal-received" role="status">
                <p className="eyebrow">Account status</p>
                <h2>This account is not banned</h2>
                <p>
                  You can sign in with this email. Check the email if you
                  expected to see a ban.
                </p>
              </div>
            ) : existingAppeal ? (
              <div className="ban-appeal-received" role="status">
                <p className="eyebrow">Appeal sent</p>
                <h2>Your appeal is waiting for review</h2>
                <p>
                  You sent this appeal
                  {appealDate ? ` on ${appealDate}` : ""}. The admins will
                  review it.
                </p>
                <p className="ban-appeal-received-message">
                  {existingAppeal.message}
                </p>
                <p>You still cannot sign in while your account is banned.</p>
              </div>
            ) : (
              <div className="ban-appeal-field">
                <label htmlFor="ban-appeal-message">
                  Why should the admins remove your ban?
                </label>
                <textarea
                  id="ban-appeal-message"
                  name="message"
                  rows={5}
                  maxLength={BAN_APPEAL_MESSAGE_MAX_LENGTH}
                  placeholder="Explain what happened and why your ban should be removed."
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    setError("");
                    setAttempted(false);
                  }}
                  aria-invalid={Boolean(
                    attempted && emailValid && messageTooShort
                  )}
                  aria-describedby="ban-appeal-message-hint"
                />
                <span className="ban-appeal-hint" id="ban-appeal-message-hint">
                  Use {BAN_APPEAL_MESSAGE_MIN_LENGTH} to{" "}
                  {BAN_APPEAL_MESSAGE_MAX_LENGTH} characters.{" "}
                  {message.trim().length}/{BAN_APPEAL_MESSAGE_MAX_LENGTH} used.
                </span>
              </div>
            )}

            <div className="ban-appeal-actions">
              {!existingAppeal && !(candidate && !accountBan) ? (
                <button
                  className="primary-action ban-appeal-submit"
                  type="submit"
                  disabled={!hydrated}
                >
                  Send appeal
                </button>
              ) : null}
              <Link
                className="account-settings-profile-link"
                href="/login?signin=1"
                onClick={() => clearBanAppealSignIn()}
              >
                Back to sign in
              </Link>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
