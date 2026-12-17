"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { NativLogo } from "@/components/nativ-logo";
import { PersonLink } from "@/components/person-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { VerifiedSeal } from "@/components/verified-seal";
import { DEMO_SIGN_IN_ACCOUNTS, type SignInErrors } from "@/lib/auth-session";
import { getVerificationBadgeTitle } from "@/lib/verification";

const loginPoints = [
  {
    title: "A calmer feed",
    body: "Following, discovery, and communities without the noise."
  },
  {
    title: "Identity you can see",
    body: `Blue ${getVerificationBadgeTitle("standard")} badges confirm a real person. Green ${getVerificationBadgeTitle("creator")} badges mark creators who can keep a pseudonym.`
  },
  {
    title: "Prototype session",
    body: "No server, no password storage. This browser remembers the account."
  }
];

export default function LoginPage() {
  const router = useRouter();
  const { user, ready, signIn, signOut } = useAuth();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const accountDisplayName = user ? profileDisplayName ?? user.displayName : null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<SignInErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [creating, setCreating] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // The guest gate links here with ?new=1 for its Create account action. The
  // static export has no server, so the query string is read in the browser.
  useEffect(() => {
    setCreating(new URLSearchParams(window.location.search).get("new") !== null);
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);

    const result = signIn({ email, password });
    if (!result.ok) {
      setErrors(result.errors);
      (result.errors.email ? emailRef : passwordRef).current?.focus();
      return;
    }

    setErrors({});
    router.replace("/");
  }

  function changeEmail(value: string) {
    setEmail(value);
    if (errors.email) {
      setErrors((current) => ({ ...current, email: undefined }));
    }
  }

  function changePassword(value: string) {
    setPassword(value);
    if (errors.password) {
      setErrors((current) => ({ ...current, password: undefined }));
    }
  }

  function chooseDemoAccount(email: string) {
    setCreating(false);
    setEmail(email);
    setPassword("demo");
    setErrors({});
    setAttempted(false);
    emailRef.current?.focus();
  }

  const signedInNote = !user
    ? ""
    : user.verificationType === "creator"
      ? `This account has a green ${getVerificationBadgeTitle("creator")} badge. Verified Creators have a large following and can keep a pseudonym.`
      : user.verificationType === "founder"
        ? `This account has the ${getVerificationBadgeTitle("founder")} badge and uses a real name. Verified-only posts and communities are open to you.`
        : user.verified
          ? `This account has a blue ${getVerificationBadgeTitle("standard")} badge. It uses a real first name with a last name or last initial.`
          : "This account is unverified, so verified-only posts, communities, and audiences stay locked.";

  return (
    <div className="app-shell">
      <header className="topbar login-topbar">
        <Link className="brand-wrap" href={user ? "/" : "/discovery"} aria-label="Nativ home">
          <NativLogo variant="primary" />
        </Link>
        <div className="header-user-controls login-topbar-actions">
          <ThemeToggle />
          <Link className="text-button login-back" href="/">← Back to feed</Link>
        </div>
      </header>

      <main className="login-page">
        <section className="login-card panel">
          {user ? (
            <div className="login-session">
              <p className="eyebrow">Signed in</p>
              <h1>You&apos;re already signed in.</h1>
              <div className="login-session-identity">
                <div className="avatar">{user.avatar}</div>
                <div>
                  <h3>
                    <PersonLink userId={user.id}>{accountDisplayName}</PersonLink>
                    {user.verified ? (
                      <VerifiedSeal
                        className="profile-verified-seal"
                        variant={user.verificationType ?? "standard"}
                        userId={user.id}
                      />
                    ) : null}
                  </h3>
                  <p className="muted">{user.email}</p>
                </div>
              </div>
              <span className={`pill soft login-status${user.verified ? " verified" : ""}`}>
                {user.verified ? "Verified account" : "Unverified account"}
              </span>
              <p className="muted login-session-note">
                {signedInNote}
              </p>
              <div className="login-session-actions">
                <Link className="primary-action" href="/">Go to feed</Link>
                <Link className="login-secondary-action" href="/profile">View profile</Link>
                <Link className="login-secondary-action" href="/settings">Account settings</Link>
              </div>
              <button
                className="text-button login-switch"
                type="button"
                onClick={() => {
                  signOut();
                  setEmail("");
                  setPassword("");
                  setShowPassword(false);
                  setErrors({});
                  setAttempted(false);
                }}
              >
                Sign in with a different account
              </button>
            </div>
          ) : (
            <div className="login-form-wrap">
              <p className="eyebrow">{creating ? "Join Nativ" : "Welcome back"}</p>
              <h1>{creating ? "Create your Nativ account" : "Sign in to Nativ"}</h1>
              <p className="muted login-intro">
                {creating
                  ? "Enter any email and any password to create this demo account. The email you use decides whether the account is verified."
                  : "Enter any email and any password. The email you use decides whether this session is verified."}
              </p>

              <div className="login-demo-accounts" aria-label="Demo accounts">
                <p className="panel-label">Try a demo account</p>
                <div className="login-demo-account-list">
                  {DEMO_SIGN_IN_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      className="login-demo-account"
                      type="button"
                      onClick={() => chooseDemoAccount(account.email)}
                    >
                      <span>
                        <strong>{account.displayName}</strong>
                        <small>{account.role}</small>
                      </span>
                      <span className="login-demo-email">{account.email}</span>
                    </button>
                  ))}
                </div>
                <p className="login-demo-note">Pick an account to fill in its email. Any password works.</p>
              </div>

              <form className="login-form" method="post" onSubmit={handleSubmit} noValidate>
                {attempted && (errors.email || errors.password) ? (
                  <p className="auth-form-alert" role="alert">
                    Check the highlighted fields and try again.
                  </p>
                ) : null}

                <div className="auth-field">
                  <label htmlFor="login-email">Email</label>
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => changeEmail(event.target.value)}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "login-email-error" : undefined}
                  />
                </div>
                {errors.email ? (
                  <p className="auth-field-error" id="login-email-error">{errors.email}</p>
                ) : null}

                <div className="auth-field">
                  <label htmlFor="login-password">Password</label>
                  <span className="auth-password-wrap">
                    <input
                      ref={passwordRef}
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      placeholder="Any password"
                      value={password}
                      onChange={(event) => changePassword(event.target.value)}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={errors.password ? "login-password-error" : undefined}
                    />
                    <button
                      className="auth-password-toggle"
                      type="button"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </span>
                </div>
                {errors.password ? (
                  <p className="auth-field-error" id="login-password-error">{errors.password}</p>
                ) : null}

                <button className="primary-action auth-submit" type="submit" disabled={!ready}>
                  {creating ? "Create account" : "Sign in"}
                </button>
              </form>

              <p className="auth-legal">
                Demo only: credentials never leave this browser and no password is
                stored. Accounts are unverified unless their email is on the
                verified list.
              </p>
            </div>
          )}
        </section>

        <section className="login-story panel">
          <p className="eyebrow">A calmer social space</p>
          <h2>{creating ? "Start something calmer." : "Welcome back to Nativ."}</h2>
          <p className="login-story-copy">
            {creating
              ? "Create a demo account and try a feed with fewer distractions, clear identity, and communities you choose."
              : "Pick up where you left off. Your feed, your people, and the communities you care about are waiting — with fewer distractions in the way."}
          </p>

          <ul className="login-points">
            {loginPoints.map((point) => (
              <li className="login-point" key={point.title}>
                <span className="login-point-mark" aria-hidden="true">✓</span>
                <span>
                  <strong>{point.title}</strong>
                  <span>{point.body}</span>
                </span>
              </li>
            ))}
          </ul>

          <p className="login-story-footnote">
            Prototype sign-in. Any password works; the email decides which demo
            account you enter.
          </p>
        </section>
      </main>
    </div>
  );
}
