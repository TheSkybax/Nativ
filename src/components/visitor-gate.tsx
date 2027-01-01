"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { readBanAppealSignIn } from "@/lib/ban-appeals";
import { hasGuestPass } from "@/lib/guest-access";
import { useAuth } from "./auth-provider";

function normalizePathname(pathname: string) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH;
  if (basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))) {
    return pathname.slice(basePath.length) || "/";
  }
  return pathname;
}

type GateCheck = {
  key: string;
  guestPass: boolean;
  appealPass: boolean;
};

/**
 * First-time visitors land on the sign-up page, whatever address they open.
 * Choosing "Look Around First" stores a guest pass, and the ban appeal page
 * stays open for someone sent there by a blocked sign-in.
 */
export function VisitorGate({ children }: { children: ReactNode }) {
  const pathname = normalizePathname(usePathname() || "/");
  const router = useRouter();
  const { user, ready } = useAuth();
  const [check, setCheck] = useState<GateCheck | null>(null);
  const isLoginPage = pathname === "/login";
  const routeKey = `${pathname}|${user ? `user:${user.id}` : "guest"}`;

  // The check is keyed to the route, so a new route always waits for a fresh
  // pass read instead of trusting the previous route's state.
  useEffect(() => {
    if (isLoginPage) {
      // Drop any earlier route's result so returning to that route after a
      // "Look Around First" click always reads the pass again.
      setCheck(null);
      return;
    }

    setCheck({
      key: routeKey,
      guestPass: hasGuestPass(),
      appealPass:
        pathname === "/ban-appeal" && readBanAppealSignIn() !== null
    });
  }, [isLoginPage, pathname, routeKey]);

  const currentCheck = check && check.key === routeKey ? check : null;
  const checking =
    !isLoginPage && !user && (!ready || currentCheck === null);
  const allowed =
    isLoginPage ||
    Boolean(user) ||
    Boolean(currentCheck?.guestPass) ||
    Boolean(currentCheck?.appealPass);

  useEffect(() => {
    if (isLoginPage || checking || allowed) {
      return;
    }

    router.replace("/login?new=1");
  }, [allowed, checking, isLoginPage, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (checking || !allowed) {
    return null;
  }

  return <>{children}</>;
}
