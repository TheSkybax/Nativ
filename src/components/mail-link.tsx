"use client";

import Link from "next/link";
import { formatMailUnreadCount } from "@/lib/mail";
import { useMail } from "./mail-provider";

export function MailLink() {
  const { unreadCount } = useMail();
  const hasUnread = unreadCount > 0;
  const label = hasUnread ? `Mail, ${unreadCount} unread` : "Mail";

  return (
    <Link
      className="mail-link"
      href="/mail"
      aria-label={label}
      title="Mail"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
      </svg>
      {hasUnread ? (
        <span className="notification-badge mail-badge" aria-hidden="true">
          {formatMailUnreadCount(unreadCount)}
        </span>
      ) : null}
    </Link>
  );
}
