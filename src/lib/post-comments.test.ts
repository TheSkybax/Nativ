import { describe, expect, it } from "vitest";
import {
  countAddedCommentsByUser,
  createCommentOverrides,
  findCommentWithOverrides,
  getCommentsWithOverrides,
  getDemoCommentsForPost,
  type PostComment
} from "./post-comments";

const addedComment: PostComment = {
  id: "comment-added-1",
  userId: "user-1",
  displayName: "Calvin M.",
  avatar: "CA",
  text: "A new comment.",
  verified: true,
  verificationType: "founder"
};

describe("comment overrides", () => {
  it("returns the seeded thread when nothing changed", () => {
    const overrides = createCommentOverrides();

    expect(getCommentsWithOverrides("post-3", overrides)).toEqual(
      getDemoCommentsForPost("post-3")
    );
  });

  it("adds a comment after the seeded ones", () => {
    const overrides = {
      ...createCommentOverrides(),
      added: { "post-3": [addedComment] }
    };

    const comments = getCommentsWithOverrides("post-3", overrides);

    expect(comments).toHaveLength(getDemoCommentsForPost("post-3").length + 1);
    expect(comments[comments.length - 1]).toEqual(addedComment);
  });

  it("edits a seeded comment without changing the fixture", () => {
    const overrides = {
      ...createCommentOverrides(),
      edited: { "comment-5": "An edited thought." }
    };

    const comments = getCommentsWithOverrides("post-3", overrides);
    const edited = comments.find((comment) => comment.id === "comment-5");

    expect(edited?.text).toBe("An edited thought.");
    expect(getDemoCommentsForPost("post-3").find((comment) => comment.id === "comment-5")?.text).toBe(
      "Exactly. Trust needs something people can see."
    );
  });

  it("edits a session-added comment", () => {
    const overrides = {
      ...createCommentOverrides(),
      added: { "post-3": [addedComment] },
      edited: { [addedComment.id]: "A changed comment." }
    };

    const comments = getCommentsWithOverrides("post-3", overrides);

    expect(comments.find((comment) => comment.id === addedComment.id)?.text).toBe(
      "A changed comment."
    );
  });

  it("hides deleted seeded and added comments", () => {
    const overrides = {
      ...createCommentOverrides(),
      added: { "post-3": [addedComment] },
      deleted: { "comment-5": true as const, [addedComment.id]: true as const }
    };

    const comments = getCommentsWithOverrides("post-3", overrides);

    expect(comments.some((comment) => comment.id === "comment-5")).toBe(false);
    expect(comments.some((comment) => comment.id === addedComment.id)).toBe(false);
    expect(comments).toHaveLength(getDemoCommentsForPost("post-3").length - 1);
  });

  it("counts posted comments per account and skips deleted ones", () => {
    const otherComment: PostComment = {
      ...addedComment,
      id: "comment-added-2",
      userId: "user-2"
    };
    const overrides = {
      ...createCommentOverrides(),
      added: {
        "post-3": [addedComment],
        "post-1": [otherComment, { ...addedComment, id: "comment-added-3" }]
      },
      edited: { [addedComment.id]: "An edited comment." }
    };

    expect(countAddedCommentsByUser(overrides, "user-1")).toBe(2);
    expect(countAddedCommentsByUser(overrides, "user-2")).toBe(1);
    expect(countAddedCommentsByUser(overrides, "user-3")).toBe(0);
    expect(countAddedCommentsByUser({
      ...overrides,
      deleted: { "comment-added-3": true as const }
    }, "user-1")).toBe(1);
  });

  it("finds seeded and added comments, but not deleted ones", () => {
    const overrides = {
      ...createCommentOverrides(),
      added: { "post-3": [addedComment] },
      deleted: { "comment-5": true as const }
    };

    expect(findCommentWithOverrides("comment-4", overrides)?.userId).toBe("user-2");
    expect(findCommentWithOverrides(addedComment.id, overrides)?.userId).toBe("user-1");
    expect(findCommentWithOverrides("comment-5", overrides)).toBeUndefined();
    expect(findCommentWithOverrides("missing-comment", overrides)).toBeUndefined();
  });
});
