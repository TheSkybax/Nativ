"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DailyPictureCameraIcon } from "@/components/daily-picture-icon";
import { useDailyPicture } from "@/components/daily-picture-provider";
import { DAILY_PICTURE_REMINDER_STORAGE_KEY } from "@/lib/daily-picture";

/**
 * In-app notification for the random daily time. It appears on every page
 * except the Daily Picture page, once per day, until dismissed or opened.
 */
export function DailyPictureReminder() {
  const daily = useDailyPicture();
  const pathname = usePathname();
  const [dismissedDate, setDismissedDate] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const isOnDailyPicturePage = pathname?.endsWith("/daily-picture") ?? false;

  useEffect(() => {
    try {
      setDismissedDate(window.localStorage.getItem(DAILY_PICTURE_REMINDER_STORAGE_KEY));
    } catch {
      setDismissedDate(null);
    }
    setLoaded(true);
  }, []);

  // Opening the page after the time counts as seeing the notification.
  useEffect(() => {
    if (!daily.ready || !daily.isOpen || !loaded || !isOnDailyPicturePage) {
      return;
    }

    if (dismissedDate === daily.dateKey) {
      return;
    }

    setDismissedDate(daily.dateKey);
    try {
      window.localStorage.setItem(DAILY_PICTURE_REMINDER_STORAGE_KEY, daily.dateKey);
    } catch {
      // Keep the in-memory dismissal when storage is unavailable.
    }
  }, [daily.dateKey, daily.isOpen, daily.ready, dismissedDate, isOnDailyPicturePage, loaded]);

  function dismiss() {
    if (!daily.ready) {
      return;
    }

    setDismissedDate(daily.dateKey);
    try {
      window.localStorage.setItem(DAILY_PICTURE_REMINDER_STORAGE_KEY, daily.dateKey);
    } catch {
      // Keep the in-memory dismissal when storage is unavailable.
    }
  }

  if (
    !daily.ready ||
    !loaded ||
    !daily.isOpen ||
    isOnDailyPicturePage ||
    dismissedDate === daily.dateKey
  ) {
    return null;
  }

  return (
    <aside className="daily-picture-reminder" aria-label="Daily Picture notification">
      <p className="sr-only" role="status">
        It&apos;s time for your Daily Picture. Take a picture from wherever you are.
      </p>
      <div className="daily-picture-reminder-icon" aria-hidden="true">
        <DailyPictureCameraIcon size={24} />
      </div>
      <div className="daily-picture-reminder-copy">
        <p className="daily-picture-reminder-label">Daily Picture</p>
        <strong>It&apos;s time.</strong>
        <p>Take a picture from wherever you are.</p>
      </div>
      <div className="daily-picture-reminder-actions">
        <Link className="daily-picture-reminder-open" href="/daily-picture" onClick={dismiss}>
          Open
        </Link>
        <button
          className="daily-picture-reminder-close"
          type="button"
          aria-label="Dismiss Daily Picture notification"
          onClick={dismiss}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </aside>
  );
}
