import { describe, expect, it } from "vitest";
import {
  DAILY_PICTURE_REMINDER_STORAGE_KEY,
  DAILY_PICTURE_WINDOW_END_HOUR,
  DAILY_PICTURE_WINDOW_START_HOUR,
  formatCalendarDate,
  formatDailyPictureTime,
  formatMinutesAfterNotification,
  formatTimeRemaining,
  getDailyPictureOpenTime,
  getDailyPictureReminderStorageKey,
  getDailyPictureSchedule,
  getFollowedDailyPictures,
  getLocalDateKey,
  getProfileDailyPhoto,
  getMinutesAfterNotification,
  isDailyPictureNotificationEligible,
  readDailyPictureReminderDismissal,
  shouldShowDailyPictureReminder,
  writeDailyPictureReminderDismissal,
  shiftLocalDateKey,
  todayResponses,
  yesterdayPictures
} from "./daily-picture";

describe("daily picture schedule", () => {
  it("picks a stable open time inside the daily window", () => {
    const morning = new Date(2026, 11, 17, 0, 1);
    const evening = new Date(2026, 11, 17, 23, 59);
    const opensAt = getDailyPictureOpenTime(morning);
    const minuteOfDay = opensAt.getHours() * 60 + opensAt.getMinutes();

    expect(opensAt.getTime()).toBe(getDailyPictureOpenTime(evening).getTime());
    expect(opensAt.getFullYear()).toBe(2026);
    expect(opensAt.getMonth()).toBe(11);
    expect(opensAt.getDate()).toBe(17);
    expect(minuteOfDay).toBeGreaterThanOrEqual(DAILY_PICTURE_WINDOW_START_HOUR * 60);
    expect(minuteOfDay).toBeLessThan(DAILY_PICTURE_WINDOW_END_HOUR * 60);
    expect(opensAt.getSeconds()).toBe(0);
  });

  it("changes the open time from one day to the next", () => {
    const openTimes = new Set(
      Array.from({ length: 10 }, (_, day) =>
        getDailyPictureOpenTime(new Date(2026, 11, 1 + day, 12)).getTime()
      )
    );

    expect(openTimes.size).toBeGreaterThan(1);
  });

  it("stays closed before today's time and opens at it", () => {
    const today = new Date(2026, 11, 17, 12);
    const opensAt = getDailyPictureOpenTime(today);
    const before = getDailyPictureSchedule(new Date(opensAt.getTime() - 60_000));
    const atTime = getDailyPictureSchedule(new Date(opensAt.getTime()));

    expect(before).toMatchObject({
      dateKey: "2026-12-17",
      yesterdayDateKey: "2026-12-16",
      isOpen: false
    });
    expect(new Date(before.opensAt).getTime()).toBe(opensAt.getTime());
    expect(atTime.isOpen).toBe(true);
  });

  it("finds yesterday across month and year boundaries", () => {
    expect(shiftLocalDateKey("2026-01-01", -1)).toBe("2025-12-31");
    expect(shiftLocalDateKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftLocalDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(getLocalDateKey(new Date(2026, 0, 1, 23, 30))).toBe("2026-01-01");
  });

  it("formats the notification time, date, and countdown", () => {
    expect(formatDailyPictureTime(new Date(2026, 11, 17, 14, 5))).toBe("2:05 PM");
    expect(formatCalendarDate("2026-12-16")).toBe("December 16");
    expect(formatTimeRemaining(30_000)).toBe("less than a minute");
    expect(formatTimeRemaining(60_000)).toBe("1 min");
    expect(formatTimeRemaining(90 * 60_000)).toBe("1 hr 30 min");
    expect(formatTimeRemaining(2 * 60 * 60_000)).toBe("2 hr");
    expect(formatTimeRemaining(0)).toBe("now");
  });

  it("reports how long after the notification a picture was posted", () => {
    const opensAt = new Date(2026, 11, 17, 13, 15);
    const postedAt = new Date(2026, 11, 17, 14, 30, 45);

    expect(getMinutesAfterNotification(opensAt, postedAt)).toBe(75);
    expect(getMinutesAfterNotification(postedAt, opensAt)).toBe(0);
    expect(getMinutesAfterNotification("not-a-date", postedAt)).toBe(0);
    expect(formatMinutesAfterNotification(0)).toBe("less than a minute");
    expect(formatMinutesAfterNotification(1)).toBe("1 min");
    expect(formatMinutesAfterNotification(75)).toBe("1 hr 15 min");
    expect(formatMinutesAfterNotification(120)).toBe("2 hr");
  });
});

describe("daily picture notification eligibility", () => {
  const opensAt = "2026-12-20T19:14:00.000Z";
  const visibility = {
    signedIn: true,
    accountCreatedAt: "2024-08-18T00:00:00.000Z",
    opensAt,
    dateKey: "2026-12-20",
    isOpen: true,
    loaded: true,
    isOnDailyPicturePage: false,
    dismissedDate: null
  };

  it("only notifies accounts that existed when today's notification launched", () => {
    expect(isDailyPictureNotificationEligible("2020-01-01T00:00:00.000Z", opensAt)).toBe(true);
    expect(isDailyPictureNotificationEligible(opensAt, opensAt)).toBe(true);
    expect(isDailyPictureNotificationEligible(opensAt, new Date(opensAt))).toBe(true);
    expect(isDailyPictureNotificationEligible("2026-12-20T19:14:01.000Z", opensAt)).toBe(false);
    expect(isDailyPictureNotificationEligible("2026-12-21T08:00:00.000Z", opensAt)).toBe(false);
    expect(
      isDailyPictureNotificationEligible("2026-12-20T20:00:00.000Z", "2026-12-21T08:00:00.000Z")
    ).toBe(true);
  });

  it("treats accounts without a usable creation date as older accounts", () => {
    expect(isDailyPictureNotificationEligible(undefined, opensAt)).toBe(true);
    expect(isDailyPictureNotificationEligible(null, opensAt)).toBe(true);
    expect(isDailyPictureNotificationEligible("not-a-date", opensAt)).toBe(true);
  });

  it("hides the reminder when signed out or for an account created after launch", () => {
    expect(shouldShowDailyPictureReminder(visibility)).toBe(true);
    expect(shouldShowDailyPictureReminder({ ...visibility, signedIn: false })).toBe(false);
    expect(
      shouldShowDailyPictureReminder({
        ...visibility,
        accountCreatedAt: "2026-12-20T20:00:00.000Z"
      })
    ).toBe(false);
  });

  it("hides the reminder before it opens, on its own page, before loading, or after dismissal", () => {
    expect(shouldShowDailyPictureReminder({ ...visibility, isOpen: false })).toBe(false);
    expect(shouldShowDailyPictureReminder({ ...visibility, loaded: false })).toBe(false);
    expect(
      shouldShowDailyPictureReminder({ ...visibility, isOnDailyPicturePage: true })
    ).toBe(false);
    expect(
      shouldShowDailyPictureReminder({ ...visibility, dismissedDate: "2026-12-20" })
    ).toBe(false);
    expect(
      shouldShowDailyPictureReminder({ ...visibility, dismissedDate: "2026-12-19" })
    ).toBe(true);
    expect(shouldShowDailyPictureReminder({ ...visibility, dateKey: "" })).toBe(false);
  });

  it("keeps reminder dismissal separate for each account", () => {
    expect(getDailyPictureReminderStorageKey("user-1")).not.toBe(
      getDailyPictureReminderStorageKey("user-3")
    );
    expect(getDailyPictureReminderStorageKey("user-1")).toContain(
      "nativ-daily-picture-reminder"
    );
  });

  it("reads and writes per-account dismissal and keeps the old dismissal as a fallback", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem(key: string) {
        return data.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        data.set(key, value);
      }
    };

    expect(readDailyPictureReminderDismissal("user-1", storage)).toBeNull();
    storage.setItem(DAILY_PICTURE_REMINDER_STORAGE_KEY, "2026-12-20");
    expect(readDailyPictureReminderDismissal("user-1", storage)).toBe("2026-12-20");

    writeDailyPictureReminderDismissal("user-1", "2026-12-20", storage);
    expect(storage.getItem(getDailyPictureReminderStorageKey("user-1"))).toBe("2026-12-20");

    storage.setItem(DAILY_PICTURE_REMINDER_STORAGE_KEY, "2026-12-19");
    expect(readDailyPictureReminderDismissal("user-1", storage)).toBe("2026-12-20");
    expect(readDailyPictureReminderDismissal("user-3", storage)).toBe("2026-12-19");
    writeDailyPictureReminderDismissal("", "2026-12-20", storage);
    writeDailyPictureReminderDismissal("user-1", "", storage);
    expect(readDailyPictureReminderDismissal("", storage)).toBeNull();
    expect(readDailyPictureReminderDismissal("user-1", null)).toBeNull();
  });
});

describe("yesterday's daily pictures", () => {
  it("provides six distinct photos from the local gallery", () => {
    expect(yesterdayPictures).toHaveLength(6);
    expect(new Set(yesterdayPictures.map((picture) => picture.imageUrl)).size).toBe(6);
    expect(yesterdayPictures.every((picture) => picture.imageUrl.includes("/daily-picture/"))).toBe(true);
    expect(yesterdayPictures.every((picture) => picture.alt.length > 0 && picture.caption.length > 0)).toBe(true);
    expect(
      yesterdayPictures.every(
        (picture) => picture.minutesAfterNotification >= 0
      )
    ).toBe(true);
  });
});

describe("today's followed responses", () => {
  it("provides local caption previews with images for when the viewer posts", () => {
    expect(todayResponses).toHaveLength(6);
    expect(todayResponses.every((picture) => picture.imageUrl.includes("/daily-picture/"))).toBe(true);
    expect(todayResponses.every((picture) => picture.alt.length > 0 && picture.caption.length > 0)).toBe(true);
    expect(
      todayResponses.every(
        (picture) => picture.minutesAfterNotification >= 0
      )
    ).toBe(true);
  });

  it("keeps only people the viewer follows and never includes the viewer", () => {
    const followed = getFollowedDailyPictures(
      todayResponses,
      new Set(["user-1", "user-2", "user-3"]),
      "user-1"
    );

    expect(followed.map((picture) => picture.userId)).toEqual(["user-2", "user-3"]);
    expect(
      getFollowedDailyPictures(yesterdayPictures, new Set(["user-5"]), null).map(
        (picture) => picture.userId
      )
    ).toEqual(["user-5"]);
    expect(getFollowedDailyPictures(todayResponses, new Set(), "user-1")).toEqual([]);
  });
});

describe("profile daily picture", () => {
  const response = todayResponses.find((picture) => picture.userId === "user-2")!;
  const base = {
    isOpen: true,
    isOwner: false,
    viewerHasShared: false,
    followsViewedProfile: false,
    ownPost: null,
    ownImageUrl: null,
    ownDisplayName: "Calvin M.",
    opensAt: "2026-12-17T13:15:00.000Z",
    response
  };

  it("is hidden before today's picture opens or when the person has no picture", () => {
    expect(getProfileDailyPhoto({ ...base, isOpen: false })).toBeNull();
    expect(getProfileDailyPhoto({ ...base, response: null })).toBeNull();
  });

  it("shows a person's picture when the viewer can see it", () => {
    expect(getProfileDailyPhoto(base)).toMatchObject({
      imageUrl: response.imageUrl,
      caption: response.caption,
      minutesAfterNotification: response.minutesAfterNotification,
      isPhotoHidden: false
    });
    expect(
      getProfileDailyPhoto({
        ...base,
        followsViewedProfile: true,
        viewerHasShared: true
      })
    ).toMatchObject({
      imageUrl: response.imageUrl,
      isPhotoHidden: false
    });
  });

  it("keeps a followed person's photo hidden until the viewer shares", () => {
    expect(
      getProfileDailyPhoto({ ...base, followsViewedProfile: true })
    ).toMatchObject({
      imageUrl: null,
      caption: response.caption,
      isPhotoHidden: true
    });
  });

  it("uses the owner's shared picture and hides the section before they share", () => {
    expect(getProfileDailyPhoto({ ...base, isOwner: true })).toBeNull();
    expect(
      getProfileDailyPhoto({
        ...base,
        isOwner: true,
        viewerHasShared: true,
        ownPost: { caption: "My view.", sharedAt: "2026-12-17T14:30:00.000Z" },
        ownImageUrl: "blob:today"
      })
    ).toEqual({
      imageUrl: "blob:today",
      alt: "Today's Daily Picture from Calvin M.",
      caption: "My view.",
      minutesAfterNotification: 75,
      isPhotoHidden: false
    });
  });
});

