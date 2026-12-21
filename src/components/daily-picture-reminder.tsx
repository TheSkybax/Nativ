"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { DailyPictureCameraIcon } from "@/components/daily-picture-icon";
import { useDailyPicture } from "@/components/daily-picture-provider";
import {
  isDailyPictureNotificationEligible,
  readDailyPictureReminderDismissal,
  shouldShowDailyPictureReminder,
  writeDailyPictureReminderDismissal
} from "@/lib/daily-picture";

/**
 * In-app notification for the random daily time. It appears on every page
 * except the Daily Picture page, once per day, until dismissed or opened.
 * It only shows for signed-in accounts that existed when today's notification
 * launched, and each account keeps its own dismissal.
 */
export function DailyPictureReminder() {
  const { user, ready: authReady } = useAuth();
  const daily = useDailyPicture();
  const pathname = usePathname();
  const userId = user?.id ?? null;
  const [dismissed, setDismissed] = useState<{ userId: string; dateKey: string } | null>(
    null
  );
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const isOnDailyPicturePage = pathname?.endsWith("/daily-picture") ?? false;
  const loaded = userId !== null && loadedUserId === userId;
  const dismissedDate = dismissed?.userId === userId ? dismissed.dateKey : null;
  const canNotify =
    authReady &&
    user !== null &&
    isDailyPictureNotificationEligible(user.createdAt, daily.opensAt);

  useEffect(() => {
    if (!userId) {
      setDismissed(null);
      setLoadedUserId(null);
      return;
    }

    const stored = readDailyPictureReminderDismissal(userId);
    setDismissed(stored ? { userId, dateKey: stored } : null);
    setLoadedUserId(userId);
  }, [userId]);

  // Opening the page after the time counts as seeing the notification.
  useEffect(() => {
    if (
      !canNotify ||
      !daily.ready ||
      !daily.isOpen ||
      !loaded ||
      !userId ||
      !isOnDailyPicturePage
    ) {
      return;
    }

    if (dismissedDate === daily.dateKey) {
      return;
    }

    setDismissed({ userId, dateKey: daily.dateKey });
    writeDailyPictureReminderDismissal(userId, daily.dateKey);
  }, [
    canNotify,
    daily.dateKey,
    daily.isOpen,
    daily.ready,
    dismissedDate,
    isOnDailyPicturePage,
    loaded,
    userId
  ]);

  function dismiss() {
    if (!daily.ready || !userId) {
      return;
    }

    setDismissed({ userId, dateKey: daily.dateKey });
    writeDailyPictureReminderDismissal(userId, daily.dateKey);
  }

  const showReminder = shouldShowDailyPictureReminder({
    signedIn: authReady && user !== null,
    accountCreatedAt: user?.createdAt,
    opensAt: daily.opensAt,
    dateKey: daily.dateKey,
    isOpen: daily.ready && daily.isOpen,
    loaded,
    isOnDailyPicturePage,
    dismissedDate
  });

  if (!showReminder) {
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
