export const DAILY_PICTURE_WINDOW_START_HOUR = 7;
export const DAILY_PICTURE_WINDOW_END_HOUR = 22;
export const DAILY_PICTURE_REMINDER_STORAGE_KEY = "nativ-daily-picture-reminder";

/** Each account dismisses its own reminder, so one account cannot hide another's. */
export function getDailyPictureReminderStorageKey(accountId: string) {
  return `${DAILY_PICTURE_REMINDER_STORAGE_KEY}:${accountId}`;
}

export type DailyPictureReminderReadStorage = Pick<Storage, "getItem">;
export type DailyPictureReminderWriteStorage = Pick<Storage, "setItem">;

function getBrowserReminderStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Reads an account's dismissal. The old single-key value is a fallback so a
 * reminder dismissed before per-account storage was added stays dismissed.
 */
export function readDailyPictureReminderDismissal(
  accountId: string,
  storage: DailyPictureReminderReadStorage | null = getBrowserReminderStorage()
): string | null {
  if (!accountId || !storage) {
    return null;
  }

  try {
    return (
      storage.getItem(getDailyPictureReminderStorageKey(accountId)) ??
      storage.getItem(DAILY_PICTURE_REMINDER_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function writeDailyPictureReminderDismissal(
  accountId: string,
  dateKey: string,
  storage: DailyPictureReminderWriteStorage | null = getBrowserReminderStorage()
) {
  if (!accountId || !dateKey || !storage) {
    return;
  }

  try {
    storage.setItem(getDailyPictureReminderStorageKey(accountId), dateKey);
  } catch {
    // Keep the in-memory dismissal when storage is unavailable.
  }
}

export type DailyPictureSchedule = {
  dateKey: string;
  yesterdayDateKey: string;
  opensAt: string;
  isOpen: boolean;
};

export type DailyPicturePhoto = {
  id: string;
  userId: string;
  displayName: string;
  avatar: string;
  caption: string;
  imageUrl: string;
  alt: string;
  /** How many minutes passed between the notification and this post. */
  minutesAfterNotification: number;
};

const publicAssetsBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit"
});
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric"
});

function padTwoDigits(value: number) {
  return String(value).padStart(2, "0");
}

export function getLocalDateKey(date: Date) {
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
}

export function shiftLocalDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const shifted = new Date(year, month - 1, day + days, 12, 0, 0, 0);
  return getLocalDateKey(shifted);
}

function hashDateKey(dateKey: string) {
  let hash = 2166136261;
  for (let index = 0; index < dateKey.length; index += 1) {
    hash ^= dateKey.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Picks a stable random minute for the date. The time stays the same all day
 * and changes the next day, so the notification arrives at an unexpected hour.
 */
export function getDailyPictureOpenTime(date: Date) {
  const dateKey = getLocalDateKey(date);
  const windowMinutes = (DAILY_PICTURE_WINDOW_END_HOUR - DAILY_PICTURE_WINDOW_START_HOUR) * 60;
  const minuteOfDay = DAILY_PICTURE_WINDOW_START_HOUR * 60 + (hashDateKey(dateKey) % windowMinutes);

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    Math.floor(minuteOfDay / 60),
    minuteOfDay % 60,
    0,
    0
  );
}

export function getDailyPictureSchedule(now: Date): DailyPictureSchedule {
  const dateKey = getLocalDateKey(now);
  const opensAt = getDailyPictureOpenTime(now);

  return {
    dateKey,
    yesterdayDateKey: shiftLocalDateKey(dateKey, -1),
    opensAt: opensAt.toISOString(),
    isOpen: now.getTime() >= opensAt.getTime()
  };
}

/**
 * Today's notification only goes to accounts that existed when it launched.
 * An account created after today's notification time waits for the next day.
 * Accounts without a usable creation date (demo accounts and older local
 * accounts) count as older than today's notification.
 */
export function isDailyPictureNotificationEligible(
  accountCreatedAt: string | null | undefined,
  opensAt: string | Date
) {
  if (!accountCreatedAt) {
    return true;
  }

  const createdTime = Date.parse(accountCreatedAt);
  const launchedTime =
    typeof opensAt === "string" ? Date.parse(opensAt) : opensAt.getTime();
  if (!Number.isFinite(createdTime) || !Number.isFinite(launchedTime)) {
    return true;
  }

  return createdTime <= launchedTime;
}

export type DailyPictureReminderVisibility = {
  signedIn: boolean;
  accountCreatedAt?: string | null;
  opensAt: string;
  dateKey: string;
  isOpen: boolean;
  loaded: boolean;
  isOnDailyPicturePage: boolean;
  dismissedDate: string | null;
};

export function shouldShowDailyPictureReminder({
  signedIn,
  accountCreatedAt,
  opensAt,
  dateKey,
  isOpen,
  loaded,
  isOnDailyPicturePage,
  dismissedDate
}: DailyPictureReminderVisibility) {
  if (
    !signedIn ||
    !loaded ||
    !isOpen ||
    !dateKey ||
    isOnDailyPicturePage ||
    dismissedDate === dateKey
  ) {
    return false;
  }

  return isDailyPictureNotificationEligible(accountCreatedAt, opensAt);
}

export function formatDailyPictureTime(value: string | Date) {
  return timeFormatter.format(typeof value === "string" ? new Date(value) : value);
}

export function formatCalendarDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) {
    return dateKey;
  }

  return dateFormatter.format(new Date(year, month - 1, day, 12, 0, 0, 0));
}

export function formatTimeRemaining(milliseconds: number) {
  if (milliseconds <= 0) {
    return "now";
  }

  if (milliseconds < 60_000) {
    return "less than a minute";
  }

  const totalMinutes = Math.ceil(milliseconds / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  if (minutes === 0) {
    return `${hours} hr`;
  }

  return `${hours} hr ${minutes} min`;
}

export function getMinutesAfterNotification(
  opensAt: string | Date,
  sharedAt: string | Date
) {
  const openedAt = new Date(opensAt).getTime();
  const postedAt = new Date(sharedAt).getTime();

  if (!Number.isFinite(openedAt) || !Number.isFinite(postedAt)) {
    return 0;
  }

  return Math.max(0, Math.floor((postedAt - openedAt) / 60_000));
}

export function formatMinutesAfterNotification(minutes: number) {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  if (safeMinutes < 1) {
    return "less than a minute";
  }

  return formatTimeRemaining(safeMinutes * 60_000);
}

export function getFollowedDailyPictures(
  pictures: readonly DailyPicturePhoto[],
  followedUserIds: ReadonlySet<string>,
  viewerId?: string | null
) {
  return pictures.filter(
    (picture) => picture.userId !== viewerId && followedUserIds.has(picture.userId)
  );
}

export type ProfileDailyPhoto = {
  imageUrl: string | null;
  alt: string;
  caption: string;
  minutesAfterNotification: number;
  isPhotoHidden: boolean;
};

/**
 * Picks the Daily Picture shown on a profile. The owner sees only the picture
 * they shared today. Other people see their demo response once today's time
 * opens. A followed person's photo stays hidden until the viewer shares too,
 * matching the Daily Picture page.
 */
export function getProfileDailyPhoto({
  isOpen,
  isOwner,
  viewerHasShared,
  followsViewedProfile,
  ownPost,
  ownImageUrl,
  ownDisplayName,
  opensAt,
  response
}: {
  isOpen: boolean;
  isOwner: boolean;
  viewerHasShared: boolean;
  followsViewedProfile: boolean;
  ownPost: { caption: string; sharedAt: string } | null;
  ownImageUrl: string | null;
  ownDisplayName: string;
  opensAt: string;
  response: DailyPicturePhoto | null;
}): ProfileDailyPhoto | null {
  if (!isOpen) {
    return null;
  }

  if (isOwner) {
    if (!ownPost || !ownImageUrl) {
      return null;
    }

    return {
      imageUrl: ownImageUrl,
      alt: `Today's Daily Picture from ${ownDisplayName}`,
      caption: ownPost.caption,
      minutesAfterNotification: getMinutesAfterNotification(opensAt, ownPost.sharedAt),
      isPhotoHidden: false
    };
  }

  if (!response) {
    return null;
  }

  const isPhotoHidden = followsViewedProfile && !viewerHasShared;

  return {
    imageUrl: isPhotoHidden ? null : response.imageUrl,
    alt: response.alt,
    caption: response.caption,
    minutesAfterNotification: response.minutesAfterNotification,
    isPhotoHidden
  };
}

/**
 * Demo gallery shown every day before the notification. When a real account
 * posts a picture, it stays on the page until the next daily rollover.
 */
export const yesterdayPictures: DailyPicturePhoto[] = [
  {
    id: "yesterday-window",
    userId: "user-4",
    displayName: "Field Notes",
    avatar: "FN",
    caption: "Rain on the window. Staying in for a bit.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/window.jpg`,
    alt: "Raindrops on a window with tiled rooftops beyond it",
    minutesAfterNotification: 12
  },
  {
    id: "yesterday-desk",
    userId: "user-2",
    displayName: "Dragonfire",
    avatar: "DF",
    caption: "Coffee, notes, and a slow start.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/desk.jpg`,
    alt: "A sunny desk with a coffee mug, notebooks, and small plants",
    minutesAfterNotification: 5
  },
  {
    id: "yesterday-sidewalk",
    userId: "user-3",
    displayName: "Maya H.",
    avatar: "MH",
    caption: "The long way home.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/sidewalk.jpg`,
    alt: "A tree-lined neighborhood sidewalk covered with autumn leaves",
    minutesAfterNotification: 24
  },
  {
    id: "yesterday-lunch",
    userId: "user-1",
    displayName: "Calvin M.",
    avatar: "CM",
    caption: "Soup and bread. A good pause.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/lunch.jpg`,
    alt: "A bowl of soup and a slice of bread on a kitchen table",
    minutesAfterNotification: 47
  },
  {
    id: "yesterday-studio",
    userId: "user-5",
    displayName: "Studio North",
    avatar: "SN",
    caption: "Sketches and swatches before lunch.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/studio.jpg`,
    alt: "A studio worktable with sketches, fabric swatches, scissors, and a desk lamp",
    minutesAfterNotification: 63
  },
  {
    id: "yesterday-park",
    userId: "user-6",
    displayName: "Horizon Labs",
    avatar: "HL",
    caption: "Looked up from the bench.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/park.jpg`,
    alt: "A park bench under leafy branches with a bright cloudy sky",
    minutesAfterNotification: 91
  }
];

/**
 * Demo responses for today's picture. The page shows only their captions until
 * the viewer posts their own picture, then reveals these images.
 */
export const todayResponses: DailyPicturePhoto[] = [
  {
    id: "today-desk",
    userId: "user-2",
    displayName: "Dragonfire",
    avatar: "DF",
    caption: "Second cup, same notebook.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/desk.jpg`,
    alt: "A sunny desk with a coffee mug, notebooks, and small plants",
    minutesAfterNotification: 6
  },
  {
    id: "today-sidewalk",
    userId: "user-3",
    displayName: "Maya H.",
    avatar: "MH",
    caption: "Took the quiet street home.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/sidewalk.jpg`,
    alt: "A tree-lined neighborhood sidewalk covered with autumn leaves",
    minutesAfterNotification: 18
  },
  {
    id: "today-window",
    userId: "user-4",
    displayName: "Field Notes",
    avatar: "FN",
    caption: "Rain on the glass again.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/window.jpg`,
    alt: "Raindrops on a window with tiled rooftops beyond it",
    minutesAfterNotification: 29
  },
  {
    id: "today-studio",
    userId: "user-5",
    displayName: "Studio North",
    avatar: "SN",
    caption: "Cutting swatches for the next small batch.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/studio.jpg`,
    alt: "A studio worktable with sketches, fabric swatches, scissors, and a desk lamp",
    minutesAfterNotification: 44
  },
  {
    id: "today-park",
    userId: "user-6",
    displayName: "Horizon Labs",
    avatar: "HL",
    caption: "A bench, a break, and a bright sky.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/park.jpg`,
    alt: "A park bench under leafy branches with a bright cloudy sky",
    minutesAfterNotification: 71
  },
  {
    id: "today-lunch",
    userId: "user-1",
    displayName: "Calvin M.",
    avatar: "CM",
    caption: "Lunch away from the desk.",
    imageUrl: `${publicAssetsBasePath}/daily-picture/lunch.jpg`,
    alt: "A bowl of soup and a slice of bread on a kitchen table",
    minutesAfterNotification: 96
  }
];

