import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoCommunityPosts } from "./communities";
import { demoDiscoveryPosts, demoPosts } from "./demo-data";
import { extraDiscoveryPosts } from "./discovery-seed-posts";

export const NOTIFICATION_READ_STORAGE_KEY = "nativ-demo-read-notifications";

export type NotificationKind = "post-like" | "post-comment" | "comment-like";

export type NotificationActor = {
  userId: string;
  displayName: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
};

export type NotificationPost = {
  id: string;
  authorId: string;
  text?: string;
  createdAt: string;
  images?: readonly unknown[];
  poll?: unknown;
  repostedBy?: unknown;
};

export type NotificationComment = {
  id: string;
  userId: string;
  displayName: string;
  avatar: string;
  text: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
  createdAt?: string;
};

export type NotificationLiker = {
  userId: string;
  displayName: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
  likedAt?: string;
  eventId?: string;
};

export type AppNotification = {
  /** Stable across reloads, so a read notification stays read. */
  id: string;
  kind: NotificationKind;
  actor: NotificationActor;
  createdAt: string;
  postId: string;
  postPreview: string;
  commentId?: string;
  commentPreview?: string;
  href: string;
};

export type BuildNotificationsInput = {
  viewerId: string;
  posts: readonly NotificationPost[];
  isDeletedPost?: (postId: string) => boolean;
  /** Hides posts and actors of people the viewer blocked, or who blocked them. */
  isBlockedUser?: (userId: string) => boolean;
  getComments: (postId: string) => readonly NotificationComment[];
  getPostLikers: (postId: string) => readonly NotificationLiker[];
  getCommentLikers: (commentId: string) => readonly NotificationLiker[];
};

export type NotificationReadMap = Record<string, string[]>;

const MAX_EXCERPT_LENGTH = 96;

function normalizeText(value: string | undefined) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function getNotificationExcerpt(
  value: string | undefined,
  maxLength = MAX_EXCERPT_LENGTH
) {
  const text = normalizeText(value);
  if (!text) {
    return "";
  }
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export function getNotificationPostPreview(
  post: Pick<NotificationPost, "text" | "images" | "poll" | "repostedBy">
) {
  const text = getNotificationExcerpt(post.text);
  if (text) {
    return text;
  }
  if (post.images?.length) {
    return "Photo post";
  }
  if (post.poll) {
    return "Poll post";
  }
  if (post.repostedBy) {
    return "Repost";
  }

  return "Post";
}

export function getNotificationHref(postId: string) {
  return `/post?post=${encodeURIComponent(postId)}`;
}

function getLikeNotificationId(
  kind: "post-like" | "comment-like",
  targetId: string,
  liker: NotificationLiker
) {
  // Seeded likes keep a stable ID so read state survives reloads. A new like
  // made in this browser gets a new event ID, so a re-like can be unread again.
  return `${kind}:${targetId}:${liker.userId}${liker.eventId ? `:${liker.eventId}` : ""}`;
}

function toActor(liker: NotificationLiker): NotificationActor {
  return {
    userId: liker.userId,
    displayName: liker.displayName,
    avatar: liker.avatar,
    verified: liker.verified,
    verificationType: liker.verificationType
  };
}

function commentToActor(comment: NotificationComment): NotificationActor {
  return {
    userId: comment.userId,
    displayName: comment.displayName,
    avatar: comment.avatar,
    verified: comment.verified,
    verificationType: comment.verificationType
  };
}

/** Every seeded post, including community posts, in the shared notification shape. */
export function getNotificationSeedPosts(): NotificationPost[] {
  const posts: NotificationPost[] = [];

  for (const post of [...demoPosts, ...demoDiscoveryPosts, ...extraDiscoveryPosts]) {
    if ("isAd" in post && post.isAd) {
      continue;
    }

    posts.push({
      id: post.id,
      authorId: post.authorId,
      text: "text" in post ? post.text : "",
      createdAt: post.createdAt
    });
  }

  for (const post of demoCommunityPosts) {
    posts.push({
      id: post.id,
      authorId: post.authorId,
      text: `${post.title}\n\n${post.body}`,
      createdAt: post.createdAt
    });
  }

  return posts;
}

/**
 * Builds like and comment notifications for the viewer's posts and comments.
 * A viewer never gets a notification for their own like or comment.
 */
export function buildNotifications({
  viewerId,
  posts,
  isDeletedPost,
  isBlockedUser,
  getComments,
  getPostLikers,
  getCommentLikers
}: BuildNotificationsInput): AppNotification[] {
  const notifications: AppNotification[] = [];
  const seen = new Set<string>();

  function add(notification: AppNotification) {
    if (seen.has(notification.id)) {
      return;
    }
    seen.add(notification.id);
    notifications.push(notification);
  }

  for (const post of posts) {
    if (isDeletedPost?.(post.id) || isBlockedUser?.(post.authorId)) {
      continue;
    }

    const postPreview = getNotificationPostPreview(post);
    const comments = getComments(post.id);

    if (post.authorId === viewerId) {
      for (const liker of getPostLikers(post.id)) {
        if (liker.userId === viewerId || isBlockedUser?.(liker.userId)) {
          continue;
        }

        add({
          id: getLikeNotificationId("post-like", post.id, liker),
          kind: "post-like",
          actor: toActor(liker),
          createdAt: liker.likedAt ?? post.createdAt,
          postId: post.id,
          postPreview,
          href: getNotificationHref(post.id)
        });
      }

      for (const comment of comments) {
        if (comment.userId === viewerId || isBlockedUser?.(comment.userId)) {
          continue;
        }

        add({
          id: `post-comment:${post.id}:${comment.id}`,
          kind: "post-comment",
          actor: commentToActor(comment),
          createdAt: comment.createdAt ?? post.createdAt,
          postId: post.id,
          postPreview,
          commentId: comment.id,
          commentPreview: getNotificationExcerpt(comment.text),
          href: getNotificationHref(post.id)
        });
      }
    }

    for (const comment of comments) {
      if (comment.userId !== viewerId) {
        continue;
      }

      const commentPreview = getNotificationExcerpt(comment.text);
      for (const liker of getCommentLikers(comment.id)) {
        if (liker.userId === viewerId || isBlockedUser?.(liker.userId)) {
          continue;
        }

        add({
          id: getLikeNotificationId("comment-like", comment.id, liker),
          kind: "comment-like",
          actor: toActor(liker),
          createdAt: liker.likedAt ?? comment.createdAt ?? post.createdAt,
          postId: post.id,
          postPreview,
          commentId: comment.id,
          commentPreview,
          href: getNotificationHref(post.id)
        });
      }
    }
  }

  return notifications.sort((left, right) => {
    const leftTime = Date.parse(left.createdAt);
    const rightTime = Date.parse(right.createdAt);
    const safeLeft = Number.isFinite(leftTime) ? leftTime : 0;
    const safeRight = Number.isFinite(rightTime) ? rightTime : 0;
    return safeRight - safeLeft || left.id.localeCompare(right.id);
  });
}

export function parseNotificationReadMap(raw: string | null): NotificationReadMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: NotificationReadMap = {};
    for (const [accountId, ids] of Object.entries(parsed)) {
      if (!accountId || !Array.isArray(ids)) {
        continue;
      }

      const cleanIds = [
        ...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))
      ];
      if (cleanIds.length) {
        map[accountId] = cleanIds;
      }
    }

    return map;
  } catch {
    return {};
  }
}

export function serializeNotificationReadMap(map: NotificationReadMap) {
  return JSON.stringify(map);
}

export function readNotificationReadMap(): NotificationReadMap {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    return parseNotificationReadMap(
      window.localStorage.getItem(NOTIFICATION_READ_STORAGE_KEY)
    );
  } catch {
    return {};
  }
}

export function writeNotificationReadMap(map: NotificationReadMap) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(NOTIFICATION_READ_STORAGE_KEY, serializeNotificationReadMap(map));
  } catch {
    // Keep the in-memory read state when storage is unavailable.
  }
}

export function markNotificationIdsRead(
  map: NotificationReadMap,
  accountId: string,
  ids: readonly string[]
): NotificationReadMap {
  if (!accountId || ids.length === 0) {
    return map;
  }

  const current = map[accountId] ?? [];
  const merged = [...new Set([...current, ...ids])];
  if (merged.length === current.length && merged.every((id, index) => id === current[index])) {
    return map;
  }

  return { ...map, [accountId]: merged };
}

export function getUnreadNotificationCount(
  notifications: readonly AppNotification[],
  readIds: readonly string[]
) {
  if (readIds.length === 0) {
    return notifications.length;
  }

  const read = new Set(readIds);
  let count = 0;
  for (const notification of notifications) {
    if (!read.has(notification.id)) {
      count += 1;
    }
  }
  return count;
}

export function formatNotificationCount(count: number) {
  const safeCount = Math.max(0, Math.floor(count));
  return safeCount > 99 ? "99+" : String(safeCount);
}
