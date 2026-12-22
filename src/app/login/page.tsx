"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { NativLogo } from "@/components/nativ-logo";
import { PersonLink } from "@/components/person-link";
import { SiteWarningBanner } from "@/components/site-warning-banner";
import { ThemeToggle } from "@/components/theme-toggle";
import { VerifiedSeal } from "@/components/verified-seal";
import { MAX_DISPLAY_NAME_LENGTH } from "@/lib/account-settings";
import { type CreateAccountErrors } from "@/lib/account-creation";
import {
  DEMO_SIGN_IN_ACCOUNTS,
  USERNAME_MAX_LENGTH
} from "@/lib/auth-session";
import { rememberBanAppealSignIn } from "@/lib/ban-appeals";
import { isFounderAdmin } from "@/lib/founder-admin";
import { isSiteModerator } from "@/lib/site-moderation";
import { getVerificationBadgeTitle } from "@/lib/verification";
import { useSiteModeration } from "@/components/use-site-moderation";

function getSafeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}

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
  const { user, ready, signIn, createAccount, signOut } = useAuth();
  const { moderatorIds, warnings } = useSiteModeration();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const accountDisplayName = user ? profileDisplayName ?? user.displayName : null;
  const viewerWarnings = user
    ? warnings.filter((warning) => warning.targetId === user.id)
    : [];
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<CreateAccountErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [creating, setCreating] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const displayNameRef = useRef<HTMLInputElement>(null);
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

    if (creating) {
      const result = createAccount({ username, displayName, email, password });
      if (!result.ok) {
        const nextErrors: CreateAccountErrors = result.errors;
        setErrors(nextErrors);
        if (nextErrors.username) {
          usernameRef.current?.focus();
        } else if (nextErrors.displayName) {
          displayNameRef.current?.focus();
        } else if (nextErrors.email) {
          emailRef.current?.focus();
        } else if (nextErrors.password) {
          passwordRef.current?.focus();
        }
        return;
      }

      setErrors({});
      const nextPath = new URLSearchParams(window.location.search).get("next");
      router.replace(getSafeNextPath(nextPath));
      return;
    }

    const result = signIn({ email, password });
    if (!result.ok) {
      if (result.bannedAccount) {
        rememberBanAppealSignIn(result.bannedAccount.email);
        setErrors({});
        setAttempted(false);
        router.replace("/ban-appeal");
        return;
      }
      const nextErrors: CreateAccountErrors = result.errors;
      setErrors(nextErrors);
      (nextErrors.email ? emailRef : passwordRef).current?.focus();
      return;
    }

    setErrors({});
    const nextPath = new URLSearchParams(window.location.search).get("next");
    router.replace(getSafeNextPath(nextPath));
  }

  function clearFieldError(field: "username" | "displayName" | "email" | "password") {
    setErrors((current) =>
      current[field] || current.form
        ? { ...current, [field]: undefined, form: undefined }
        : current
    );
  }

  function changeUsername(value: string) {
    setUsername(value);
    clearFieldError("username");
  }

  function changeDisplayName(value: string) {
    setDisplayName(value);
    clearFieldError("displayName");
  }

  function changeEmail(value: string) {
    setEmail(value);
    clearFieldError("email");
  }

  function changePassword(value: string) {
    setPassword(value);
    clearFieldError("password");
  }

  function switchMode(nextCreating: boolean) {
    setCreating(nextCreating);
    setErrors({});
    setAttempted(false);
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    if (nextCreating) {
      params.set("new", "1");
    } else {
      params.delete("new");
    }
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${path}?${query}` : path);
  }

  function chooseDemoAccount(email: string) {
    switchMode(false);
    setEmail(email);
    setPassword("demo");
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

      <SiteWarningBanner warnings={viewerWarnings} />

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
                  <p className="muted">@{user.username} · {user.email}</p>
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
                {isFounderAdmin(user) ? (
                  <Link className="login-secondary-action founder-admin-link" href="/admin">Admin</Link>
                ) : null}
                {isSiteModerator(user, moderatorIds) ? (
                  <Link className="login-secondary-action site-moderator-link" href="/moderator">Moderator</Link>
                ) : null}
              </div>
              <button
                className="text-button login-switch"
                type="button"
                onClick={() => {
                  signOut();
                  setUsername("");
                  setDisplayName("");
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
                  ? "Pick a username and display name, then enter any new email and any password. Accounts you create here start unverified."
                  : "Enter any email and any password. The email you use decides whether this session is verified."}
              </p>

              {!creating ? (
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
              ) : null}

              <form className="login-form" method="post" onSubmit={handleSubmit} noValidate>
                {attempted && (errors.username || errors.displayName || errors.email || errors.password || errors.form) ? (
                  <p className="auth-form-alert" role="alert">
                    {errors.form ?? "Check the highlighted fields and try again."}
                  </p>
                ) : null}

                {creating ? (
                  <>
                    <div className="auth-field">
                      <label htmlFor="login-username">Username</label>
                      <input
                        ref={usernameRef}
                        id="login-username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        maxLength={USERNAME_MAX_LENGTH}
                        placeholder="yourname"
                        value={username}
                        onChange={(event) => changeUsername(event.target.value)}
                        aria-invalid={Boolean(errors.username)}
                        aria-describedby={errors.username
                          ? "login-username-hint login-username-error"
                          : "login-username-hint"}
                      />
                      <span className="auth-field-hint" id="login-username-hint">
                        Your username cannot be changed after you create your account.
                      </span>
                    </div>
                    {errors.username ? (
                      <p className="auth-field-error" id="login-username-error">{errors.username}</p>
                    ) : null}

                    <div className="auth-field">
                      <label htmlFor="login-display-name">Display name</label>
                      <input
                        ref={displayNameRef}
                        id="login-display-name"
                        name="displayName"
                        type="text"
                        autoComplete="nickname"
                        required
                        maxLength={MAX_DISPLAY_NAME_LENGTH}
                        placeholder="How your name appears"
                        value={displayName}
                        onChange={(event) => changeDisplayName(event.target.value)}
                        aria-invalid={Boolean(errors.displayName)}
                        aria-describedby={errors.displayName
                          ? "login-display-name-hint login-display-name-error"
                          : "login-display-name-hint"}
                      />
                      <span className="auth-field-hint" id="login-display-name-hint">
                        You can change your display name only until you verify your account.
                      </span>
                    </div>
                    {errors.displayName ? (
                      <p className="auth-field-error" id="login-display-name-error">{errors.displayName}</p>
                    ) : null}
                  </>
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
                      autoComplete={creating ? "new-password" : "current-password"}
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

              <p className="auth-switch">
                {creating ? (
                  <>
                    Already have a Nativ account?{" "}
                    <button
                      className="auth-switch-button"
                      type="button"
                      onClick={() => switchMode(false)}
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    New to Nativ?{" "}
                    <button
                      className="auth-switch-button"
                      type="button"
                      onClick={() => switchMode(true)}
                    >
                      Create account
                    </button>
                  </>
                )}
              </p>

              <p className="auth-legal">
                Demo only: credentials never leave this browser and no password is
                stored. Signing in with a verified demo email opens that verified
                account. Accounts you create here start unverified.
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
            {creating
              ? "Prototype account creation. Pick a username and display name; accounts created here are unverified and stay in this browser."
              : "Prototype sign-in. Any password works; the email decides which demo account you enter."}
          </p>
        </section>
      </main>
    </div>
  );
}
