import { describe, expect, it } from "vitest";
import {
  buildNotifications,
  formatNotificationCount,
  getNotificationExcerpt,
  getNotificationPostPreview,
  getNotificationSeedPosts,
  getUnreadNotificationCount,
  markNotificationIdsRead,
  parseNotificationReadMap,
  serializeNotificationReadMap,
  type NotificationComment,
  type NotificationLiker,
  type NotificationPost
} from "./notifications";
import { getDemoCommentsForPost } from "./post-comments";
import { getDemoLikersForComment, getDemoLikersForPost } from "./post-likes";

function liker(userId: string, likedAt = "2026-12-19T10:00:00.000Z"): NotificationLiker {
  return {
    userId,
    displayName: userId,
    avatar: userId.slice(0, 2).toUpperCase(),
    likedAt
  };
}

function comment(
  id: string,
  userId: string,
  text = "A comment",
  createdAt = "2026-12-19T10:00:00.000Z"
): NotificationComment {
  return {
    id,
    userId,
    displayName: userId,
    avatar: userId.slice(0, 2).toUpperCase(),
    text,
    verified: false,
    createdAt
  };
}

describe("notifications", () => {
  it("collects seeded likes and comments on the founder's posts and comments", () => {
    const notifications = buildNotifications({
      viewerId: "user-1",
      posts: getNotificationSeedPosts(),
      getComments: getDemoCommentsForPost,
      getPostLikers: getDemoLikersForPost,
      getCommentLikers: getDemoLikersForComment
    });

    const postLikes = notifications.filter((entry) => entry.kind === "post-like");
    const postComments = notifications.filter((entry) => entry.kind === "post-comment");
    const commentLikes = notifications.filter((entry) => entry.kind === "comment-like");

    expect(postLikes).toHaveLength(getDemoLikersForPost("post-1").length);
    expect(postLikes.every((entry) => entry.postId === "post-1")).toBe(true);
    expect(postComments).toHaveLength(2);
    expect(postComments.map((entry) => entry.actor.displayName)).toEqual(
      expect.arrayContaining(["Dragonfire", "Maya H."])
    );
    expect(commentLikes).toHaveLength(6);
    expect(commentLikes.every((entry) => entry.commentId === "comment-5")).toBe(true);
    expect(commentLikes.every((entry) => entry.postId === "post-3")).toBe(true);
    expect(notifications.every((entry) => entry.actor.userId !== "user-1")).toBe(true);
    expect(notifications.every((entry) => entry.href.startsWith("/post?post="))).toBe(true);
    expect(new Set(notifications.map((entry) => entry.id)).size).toBe(notifications.length);
  });

  it("drops notifications from blocked people and blocked posts", () => {
    const notifications = buildNotifications({
      viewerId: "user-1",
      posts: getNotificationSeedPosts(),
      isBlockedUser: (userId) => userId === "user-3",
      getComments: getDemoCommentsForPost,
      getPostLikers: getDemoLikersForPost,
      getCommentLikers: getDemoLikersForComment
    });

    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications.some((entry) => entry.actor.userId === "user-3")).toBe(false);
    expect(notifications.some((entry) => entry.postId === "post-3")).toBe(false);
    expect(
      notifications.some(
        (entry) => entry.kind === "post-comment" && entry.actor.displayName === "Maya H."
      )
    ).toBe(false);
  });

  it("keeps only other people's activity on the viewer's posts and comments", () => {
    const posts: NotificationPost[] = [
      { id: "own-post", authorId: "viewer", text: "My post", createdAt: "2026-12-19T09:00:00.000Z" },
      { id: "other-post", authorId: "other", text: "Their post", createdAt: "2026-12-19T09:00:00.000Z" },
      { id: "deleted-post", authorId: "viewer", text: "Gone", createdAt: "2026-12-19T09:00:00.000Z" }
    ];
    const commentsByPost: Record<string, readonly NotificationComment[]> = {
      "own-post": [
        comment("other-on-own", "other", "Nice post", "2026-12-19T11:00:00.000Z"),
        comment("viewer-on-own", "viewer", "My follow-up", "2026-12-19T10:15:00.000Z")
      ],
      "other-post": [
        comment("viewer-on-other", "viewer", "My comment there", "2026-12-19T10:30:00.000Z"),
        comment("other-on-other", "other", "Not mine", "2026-12-19T10:45:00.000Z")
      ],
      "deleted-post": [comment("other-on-deleted", "other")]
    };
    const postLikers: Record<string, readonly NotificationLiker[]> = {
      "own-post": [liker("other-liker"), liker("viewer")],
      "other-post": [liker("other-liker-2")],
      "deleted-post": [liker("other-liker-3")]
    };
    const commentLikers: Record<string, readonly NotificationLiker[]> = {
      "other-on-own": [liker("not-for-viewer")],
      "viewer-on-own": [liker("comment-liker"), liker("viewer")],
      "viewer-on-other": [liker("comment-liker-2")],
      "other-on-other": [liker("not-for-viewer-2")]
    };

    const notifications = buildNotifications({
      viewerId: "viewer",
      posts,
      isDeletedPost: (postId) => postId === "deleted-post",
      getComments: (postId) => commentsByPost[postId] ?? [],
      getPostLikers: (postId) => postLikers[postId] ?? [],
      getCommentLikers: (commentId) => commentLikers[commentId] ?? []
    });

    expect(notifications.map((entry) => entry.id).sort()).toEqual([
      "comment-like:viewer-on-other:comment-liker-2",
      "comment-like:viewer-on-own:comment-liker",
      "post-comment:own-post:other-on-own",
      "post-like:own-post:other-liker"
    ]);
    expect(notifications.every((entry) => entry.actor.userId !== "viewer")).toBe(true);
    expect(notifications.some((entry) => entry.postId === "other-post" && entry.kind === "post-like")).toBe(false);
    expect(
      notifications.some(
        (entry) => entry.kind === "comment-like" && entry.commentId === "other-on-own"
      )
    ).toBe(false);
    expect(notifications.some((entry) => entry.postId === "deleted-post")).toBe(false);
    // Newest activity comes first.
    expect(notifications[0].id).toBe("post-comment:own-post:other-on-own");
  });

  it("saves per-account read state and counts only unread notifications", () => {
    const notifications = buildNotifications({
      viewerId: "viewer",
      posts: [{ id: "post", authorId: "viewer", text: "Post", createdAt: "2026-12-19T09:00:00.000Z" }],
      getComments: () => [comment("comment", "other")],
      getPostLikers: () => [liker("one"), liker("two")],
      getCommentLikers: () => []
    });

    expect(notifications).toHaveLength(3);
    let readMap = parseNotificationReadMap(
      serializeNotificationReadMap({ other: ["keep-me"] })
    );
    readMap = markNotificationIdsRead(readMap, "viewer", [notifications[0].id]);
    expect(readMap.other).toEqual(["keep-me"]);
    expect(getUnreadNotificationCount(notifications, readMap.viewer ?? [])).toBe(2);
    expect(markNotificationIdsRead(readMap, "viewer", [notifications[0].id])).toBe(readMap);

    expect(parseNotificationReadMap("not json")).toEqual({});
    expect(parseNotificationReadMap("[1,2]")).toEqual({});
    expect(
      parseNotificationReadMap(JSON.stringify({ viewer: ["a", "a", 4, ""], bad: "nope" }))
    ).toEqual({ viewer: ["a"] });
  });

  it("gives a new in-session like its own notification id", () => {
    const posts: NotificationPost[] = [
      { id: "post", authorId: "viewer", text: "Post", createdAt: "2026-12-19T09:00:00.000Z" }
    ];
    const buildWith = (eventId?: string) =>
      buildNotifications({
        viewerId: "viewer",
        posts,
        getComments: () => [],
        getPostLikers: () => [{ ...liker("other"), eventId }],
        getCommentLikers: () => []
      });

    const seeded = buildWith();
    const first = buildWith("event-1");
    const again = buildWith("event-1");
    const relike = buildWith("event-2");

    expect(first[0].id).toBe(again[0].id);
    expect(seeded[0].id).not.toBe(first[0].id);
    expect(first[0].id).not.toBe(relike[0].id);
  });

  it("formats the red badge count and excerpts", () => {
    expect(formatNotificationCount(1)).toBe("1");
    expect(formatNotificationCount(27)).toBe("27");
    expect(formatNotificationCount(100)).toBe("99+");
    expect(formatNotificationCount(-3)).toBe("0");

    expect(getNotificationExcerpt("  One   two\nthree  ")).toBe("One two three");
    const long = "word ".repeat(40);
    const excerpt = getNotificationExcerpt(long, 20);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(20);

    expect(getNotificationPostPreview({ text: "" })).toBe("Post");
    expect(getNotificationPostPreview({ text: "", images: [{}] })).toBe("Photo post");
    expect(getNotificationPostPreview({ text: "", poll: {} })).toBe("Poll post");
    expect(getNotificationPostPreview({ text: "", repostedBy: {} })).toBe("Repost");
  });
});
