"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import type { ReactNode } from "react";
import {
  NOTIFICATION_READ_STORAGE_KEY,
  buildNotifications,
  getNotificationSeedPosts,
  getUnreadNotificationCount,
  markNotificationIdsRead,
  readNotificationReadMap,
  writeNotificationReadMap,
  type AppNotification,
  type NotificationReadMap
} from "@/lib/notifications";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { usePostComments } from "./post-comments-provider";
import { usePostLikes } from "./post-likes-provider";
import { usePostMutations } from "./post-mutations-provider";

type NotificationsContextValue = {
  notifications: readonly AppNotification[];
  unreadCount: number;
  markAllRead: () => void;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);
const seedPosts = getNotificationSeedPosts();
const EMPTY_READ_IDS: readonly string[] = [];

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { isBlocked } = useBlocks();
  const viewerId = user?.id ?? null;
  const { localPosts, resolvePost, isDeleted } = usePostMutations();
  const { getLikers, getCommentLikers } = usePostLikes();
  const { getComments } = usePostComments();
  const [readMap, setReadMap] = useState<NotificationReadMap>(() =>
    readNotificationReadMap()
  );

  // A second tab can clear the badge too. Read state stays per account.
  useEffect(() => {
    function syncReadState(event: StorageEvent) {
      if (event.key !== NOTIFICATION_READ_STORAGE_KEY && event.key !== null) {
        return;
      }
      setReadMap(readNotificationReadMap());
    }

    window.addEventListener("storage", syncReadState);
    return () => window.removeEventListener("storage", syncReadState);
  }, []);

  const notifications = useMemo(() => {
    if (!viewerId) {
      return [];
    }

    return buildNotifications({
      viewerId,
      posts: [...localPosts.map(resolvePost), ...seedPosts],
      isDeletedPost: isDeleted,
      isBlockedUser: isBlocked,
      getComments,
      getPostLikers: getLikers,
      getCommentLikers
    }).filter((notification) => !isBlocked(notification.actor.userId));
  }, [
    getCommentLikers,
    getComments,
    getLikers,
    isBlocked,
    isDeleted,
    localPosts,
    resolvePost,
    viewerId
  ]);

  const readIds = viewerId ? readMap[viewerId] ?? EMPTY_READ_IDS : EMPTY_READ_IDS;
  const unreadCount = useMemo(
    () => getUnreadNotificationCount(notifications, readIds),
    [notifications, readIds]
  );

  const markAllRead = useCallback(() => {
    if (!viewerId || notifications.length === 0) {
      return;
    }

    const next = markNotificationIdsRead(
      readMap,
      viewerId,
      notifications.map((notification) => notification.id)
    );
    if (next === readMap) {
      return;
    }

    writeNotificationReadMap(next);
    setReadMap(next);
  }, [notifications, readMap, viewerId]);

  const value = useMemo(
    () => ({ notifications, unreadCount, markAllRead }),
    [markAllRead, notifications, unreadCount]
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications must be used within NotificationsProvider.");
  }
  return context;
}
