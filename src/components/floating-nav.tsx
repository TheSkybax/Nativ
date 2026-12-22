"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isFounderAdmin } from "@/lib/founder-admin";
import { isSiteModerator } from "@/lib/site-moderation";
import { useAuth } from "./auth-provider";
import { MailLink } from "./mail-link";
import { NativLogo } from "./nativ-logo";
import { NotificationsButton } from "./notifications-button";
import { ProfileAvatar } from "./profile-avatar";
import { useProfileAppearance } from "./profile-appearance-provider";
import { ThemeToggle } from "./theme-toggle";
import { useSiteModeration } from "./use-site-moderation";
import { VerifiedSeal } from "./verified-seal";

const NAV_ITEMS: readonly { href: string; label: string; icon: ReactNode }[] = [
  {
    href: "/",
    label: "Following",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="m3 10.8 9-7.3 9 7.3" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M10 20v-5.2h4V20" />
      </svg>
    )
  },
  {
    href: "/discovery",
    label: "Discovery",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" />
        <path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z" />
      </svg>
    )
  },
  {
    href: "/communities",
    label: "Communities",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M16 20v-1.8a3.7 3.7 0 0 0-3.7-3.7H6.7A3.7 3.7 0 0 0 3 18.2V20" />
        <circle cx="9.5" cy="7.5" r="3.5" />
        <path d="M21 20v-1.8a3.7 3.7 0 0 0-2.8-3.6" />
        <path d="M15 4.2a3.5 3.5 0 0 1 0 6.6" />
      </svg>
    )
  },
  {
    href: "/daily-picture",
    label: "Daily Picture",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 8.5h3L8.5 6h7L17 8.5h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5Z" />
        <circle cx="12" cy="14" r="3.3" />
      </svg>
    )
  }
];

function normalizePathname(pathname: string) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH;
  if (basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))) {
    return pathname.slice(basePath.length) || "/";
  }
  return pathname;
}

function isActivePath(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * True once the window has scrolled down by at least one full viewport. On a
 * page shorter than two screens, reaching the bottom counts as one page down.
 * The threshold is kept while the bar is visible, so content that loads below
 * the reader (like Discovery's next page) cannot make the bar vanish mid-scroll.
 */
function useOnePageScrolled(pathname: string) {
  const [visible, setVisible] = useState(false);
  const thresholdRef = useRef<number | null>(null);

  useEffect(() => {
    thresholdRef.current = null;

    const update = () => {
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight -
          document.documentElement.clientHeight
      );
      if (maxScroll === 0) {
        thresholdRef.current = null;
        setVisible(false);
        return;
      }

      if (thresholdRef.current === null) {
        const threshold = Math.min(window.innerHeight, maxScroll);
        if (window.scrollY >= threshold) {
          thresholdRef.current = threshold;
          setVisible(true);
        } else {
          setVisible(false);
        }
        return;
      }

      if (window.scrollY < thresholdRef.current) {
        thresholdRef.current = null;
        setVisible(false);
      }
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    resizeObserver?.observe(document.documentElement);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      resizeObserver?.disconnect();
    };
  }, [pathname]);

  return visible;
}

export function FloatingNav() {
  const pathname = usePathname();
  const activePath = normalizePathname(pathname);
  const visible = useOnePageScrolled(pathname);
  const { user: viewer, signOut } = useAuth();
  const { moderatorIds } = useSiteModeration();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const navRef = useRef<HTMLElement | null>(null);

  // Dialogs make the app shell inert while they are open. The portal lives
  // outside that shell, so mirror the shell's inert state onto the bar to keep
  // its links and controls out of the accessibility tree as well.
  useEffect(() => {
    if (!visible) {
      return;
    }

    const nav = navRef.current;
    const shell = document.querySelector<HTMLElement>(".app-shell");
    if (!nav || !shell) {
      return;
    }

    const syncInert = () => {
      nav.toggleAttribute("inert", shell.hasAttribute("inert"));
    };

    syncInert();
    const observer = new MutationObserver(syncInert);
    observer.observe(shell, { attributes: true, attributeFilter: ["inert"] });
    return () => observer.disconnect();
  }, [visible]);

  if (!visible) {
    return null;
  }

  const viewerName = viewer ? profileDisplayName ?? viewer.displayName : null;

  return createPortal(
    <nav ref={navRef} className="floating-nav" aria-label="Compact navigation">
      <Link
        className="floating-nav-brand"
        href={viewer ? "/" : "/discovery"}
        aria-label="Nativ home"
      >
        <NativLogo variant="primary" />
      </Link>

      <div className="floating-nav-links">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(activePath, item.href);
          return (
            <Link
              key={item.href}
              className="floating-nav-link"
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={item.label}
            >
              {item.icon}
              <span className="floating-nav-label">{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="floating-nav-controls">
        {viewer ? (
          <>
            <ThemeToggle compact />
            <NotificationsButton idPrefix="floating-notifications" />
            <MailLink />
            <Link
              className="account-settings-link floating-nav-settings"
              href="/settings"
              aria-label="Account settings"
              title="Account settings"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </Link>
            {isFounderAdmin(viewer) ? (
              <Link
                className="account-settings-link floating-nav-settings founder-admin-link"
                href="/admin"
                aria-label="Admin"
                title="Admin"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 10 4.1-1.6 7-5.6 7-10V6l-7-3Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </Link>
            ) : null}
            {isSiteModerator(viewer, moderatorIds) ? (
              <Link
                className="account-settings-link floating-nav-settings site-moderator-link"
                href="/moderator"
                aria-label="Moderator"
                title="Moderator"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 10 4.1-1.6 7-5.6 7-10V6l-7-3Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </Link>
            ) : null}
            <Link
              className="floating-nav-profile"
              href="/profile"
              aria-label={`Profile: ${viewerName || viewer.displayName || "Member"}`}
              title="Profile"
            >
              <ProfileAvatar
                className="nav-avatar"
                userId={viewer.id}
                fallback={viewer.avatar ?? viewerName?.slice(0, 2) ?? "NA"}
              />
              {viewer.verified ? (
                <VerifiedSeal
                  className="user-profile-verified-seal"
                  variant={viewer.verificationType ?? "standard"}
                  userId={viewer.id}
                />
              ) : null}
            </Link>
            <button
              className="floating-nav-sign-out"
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10" />
                <path d="m14.5 8 4 4-4 4" />
                <path d="M18.5 12H9" />
              </svg>
            </button>
          </>
        ) : (
          <>
            <ThemeToggle compact />
            <Link className="sign-in-link floating-nav-sign-in" href="/login">
              Sign in
            </Link>
          </>
        )}
      </div>
    </nav>,
    document.body
  );
}
