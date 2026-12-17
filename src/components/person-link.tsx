import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getProfileHref } from "@/lib/profile-href";

/**
 * Links a person's name to their profile. Every known person has a profile
 * route, including community names and people invited to a community.
 */
export function PersonLink({
  userId,
  className,
  style,
  children
}: {
  userId: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Link
      className={className ? `person-name-link ${className}` : "person-name-link"}
      href={getProfileHref(userId)}
      style={style}
    >
      {children}
    </Link>
  );
}
