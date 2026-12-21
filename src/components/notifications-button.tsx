"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatNotificationCount, type AppNotification } from "@/lib/notifications";
import { useNotifications } from "./notifications-provider";
import { VerifiedSeal } from "./verified-seal";

function getNotificationAction(notification: AppNotification) {
  if (notification.kind === "post-like") {
    return "liked your post";
  }
  if (notification.kind === "comment-like") {
    return "liked your comment";
  }
  return "commented on your post";
}

function getNotificationQuote(notification: AppNotification) {
  if (notification.kind === "post-like") {
    return notification.postPreview;
  }
  return notification.commentPreview
    ? `“${notification.commentPreview}”`
    : notification.postPreview;
}

function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
    hour: "numeric",
    minute: "2-digit"
  });
}

export function NotificationsButton({
  idPrefix = "notifications"
}: {
  idPrefix?: string;
} = {}) {
  const { notifications, unreadCount, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const hasUnread = unreadCount > 0;
  const badgeLabel = formatNotificationCount(unreadCount);
  const panelId = `${idPrefix}-panel`;
  const headingId = `${idPrefix}-title`;

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !containerRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function togglePanel() {
    if (open) {
      setOpen(false);
      return;
    }

    // Opening the list counts as seeing all current notifications.
    markAllRead();
    setOpen(true);
  }

  function closePanel(returnFocus = false) {
    setOpen(false);
    if (returnFocus) {
      buttonRef.current?.focus();
    }
  }

  return (
    <div className="notification-center" ref={containerRef}>
      <button
        ref={buttonRef}
        className="notification-bell"
        type="button"
        aria-label={
          hasUnread ? `Notifications, ${unreadCount} unread` : "Notifications"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        title="Notifications"
        onClick={togglePanel}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {hasUnread ? (
          <span className="notification-badge" aria-hidden="true">
            {badgeLabel}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="notification-panel"
          id={panelId}
          role="dialog"
          aria-labelledby={headingId}
        >
          <div className="notification-panel-head">
            <div>
              <p className="panel-label">Activity</p>
              <h2 id={headingId}>Notifications</h2>
            </div>
            <button
              className="notification-panel-close"
              type="button"
              aria-label="Close notifications"
              onClick={() => closePanel(true)}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          {notifications.length ? (
            <ul className="notification-list">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <Link
                    className="notification-item"
                    href={notification.href}
                    onClick={() => closePanel()}
                  >
                    <span className="notification-avatar" aria-hidden="true">
                      {notification.actor.avatar}
                    </span>
                    <span className="notification-item-body">
                      <span className="notification-item-title">
                        <strong>{notification.actor.displayName}</strong>
                        {notification.actor.verified ? (
                          <VerifiedSeal
                            className="notification-verified-seal"
                            variant={notification.actor.verificationType ?? "standard"}
                            userId={notification.actor.userId}
                          />
                        ) : null}
                        <span> {getNotificationAction(notification)}</span>
                      </span>
                      <span className="notification-excerpt">
                        {getNotificationQuote(notification)}
                      </span>
                      <time
                        className="notification-time"
                        dateTime={notification.createdAt}
                      >
                        {formatNotificationTime(notification.createdAt)}
                      </time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="notification-empty">
              No notifications yet. Likes and comments on your posts or comments
              will show here.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
