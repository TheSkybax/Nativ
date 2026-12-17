"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { getDailyPictureOpenTime, getDailyPictureSchedule } from "@/lib/daily-picture";

export type DailyPicturePost = {
  userId: string;
  dateKey: string;
  file: File;
  caption: string;
  sharedAt: string;
};

export type DailyPictureShareInput = {
  userId: string;
  file: File;
  caption: string;
};

export type DailyPictureContextValue = {
  ready: boolean;
  dateKey: string;
  yesterdayDateKey: string;
  opensAt: string;
  isOpen: boolean;
  todayPost: DailyPicturePost | null;
  shareTodayPicture: (input: DailyPictureShareInput) => void;
};

const ignoreShare = () => {};

const loadingState: DailyPictureContextValue = {
  ready: false,
  dateKey: "",
  yesterdayDateKey: "",
  opensAt: "",
  isOpen: false,
  todayPost: null,
  shareTodayPicture: ignoreShare
};

const DailyPictureContext = createContext<DailyPictureContextValue | null>(null);

/**
 * One daily clock for the whole app. The timer wakes at today's opening time
 * and at midnight, so the page and the reminder switch together without
 * polling. Today's shared picture lives here too, so it survives page changes.
 */
export function DailyPictureProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [now, setNow] = useState<Date | null>(null);
  const [posts, setPosts] = useState<Record<string, DailyPicturePost>>({});
  const boundaryTimer = useRef<number | null>(null);

  useEffect(() => {
    function scheduleUpdate() {
      if (boundaryTimer.current !== null) {
        window.clearTimeout(boundaryTimer.current);
      }

      const current = new Date();
      setNow(current);

      const opensAt = getDailyPictureOpenTime(current);
      const nextBoundary =
        current.getTime() < opensAt.getTime()
          ? opensAt
          : new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1, 0, 0, 0, 0);
      const delay = Math.max(50, nextBoundary.getTime() - current.getTime() + 50);

      boundaryTimer.current = window.setTimeout(scheduleUpdate, delay);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        scheduleUpdate();
      }
    }

    scheduleUpdate();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", scheduleUpdate);

    return () => {
      if (boundaryTimer.current !== null) {
        window.clearTimeout(boundaryTimer.current);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", scheduleUpdate);
    };
  }, []);

  const schedule = now ? getDailyPictureSchedule(now) : null;
  const dateKey = schedule?.dateKey ?? "";
  const yesterdayDateKey = schedule?.yesterdayDateKey ?? "";
  const opensAt = schedule?.opensAt ?? "";
  const isOpen = schedule?.isOpen ?? false;
  const postKey = user && dateKey ? `${user.id}:${dateKey}` : "";
  const todayPost = postKey ? posts[postKey] ?? null : null;

  const shareTodayPicture = useCallback(
    ({ userId, file, caption }: DailyPictureShareInput) => {
      if (!dateKey) {
        return;
      }

      const key = `${userId}:${dateKey}`;
      setPosts((current) => {
        if (current[key]) {
          return current;
        }

        return {
          ...current,
          [key]: {
            userId,
            dateKey,
            file,
            caption: caption.trim(),
            sharedAt: new Date().toISOString()
          }
        };
      });
    },
    [dateKey]
  );

  const value = useMemo<DailyPictureContextValue>(
    () =>
      dateKey
        ? {
            ready: true,
            dateKey,
            yesterdayDateKey,
            opensAt,
            isOpen,
            todayPost,
            shareTodayPicture
          }
        : loadingState,
    [dateKey, isOpen, opensAt, shareTodayPicture, todayPost, yesterdayDateKey]
  );

  return (
    <DailyPictureContext.Provider value={value}>
      {children}
    </DailyPictureContext.Provider>
  );
}

export function useDailyPicture() {
  const context = useContext(DailyPictureContext);
  if (!context) {
    throw new Error("useDailyPicture must be used within DailyPictureProvider");
  }

  return context;
}
