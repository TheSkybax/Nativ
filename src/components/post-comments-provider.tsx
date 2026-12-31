"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  countAddedCommentsByUser,
  createCommentOverrides,
  findCommentWithOverrides,
  getCommentsWithOverrides,
  type CommentOverrides,
  type PostComment
} from "@/lib/post-comments";
import { applyFounderGrantToActor } from "@/lib/founder-admin";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { isBlockedPair } from "@/lib/social-rules";
import { useFounderGrantIds } from "./use-founder-grants";

type PostCommentsContextValue = {
  getComments: (postId: string) => readonly PostComment[];
  addComment: (postId: string, comment: PostComment) => void;
  updateComment: (commentId: string, text: string) => void;
  deleteComment: (commentId: string) => void;
  /** Comments posted by one account in this session, for badge progress. */
  getAuthoredCommentCount: (userId: string) => number;
};

const PostCommentsContext = createContext<PostCommentsContextValue | null>(null);

export function PostCommentsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const founderGrantIds = useFounderGrantIds();
  const { blockedPairs } = useBlocks();
  const viewerId = user?.id ?? null;
  const [overrides, setOverrides] = useState<CommentOverrides>(createCommentOverrides);

  const getComments = useCallback(
    (postId: string) => {
      const comments = getCommentsWithOverrides(postId, overrides);
      const visible = viewerId
        ? comments.filter(
            (comment) => !isBlockedPair(viewerId, comment.userId, blockedPairs)
          )
        : comments;
      if (!founderGrantIds.length) {
        return visible;
      }
      return visible.map((comment) =>
        applyFounderGrantToActor(comment, comment.userId, founderGrantIds)
      );
    },
    [blockedPairs, founderGrantIds, overrides, viewerId]
  );

  const addComment = useCallback((postId: string, comment: PostComment) => {
    const stampedComment = comment.createdAt
      ? comment
      : { ...comment, createdAt: new Date().toISOString() };
    setOverrides((current) => ({
      ...current,
      added: {
        ...current.added,
        [postId]: [...(current.added[postId] ?? []), stampedComment]
      }
    }));
  }, []);

  const updateComment = useCallback(
    (commentId: string, text: string) => {
      const trimmed = text.trim();
      if (!user || !trimmed) {
        return;
      }

      setOverrides((current) => {
        const comment = findCommentWithOverrides(commentId, current);
        if (!comment || comment.userId !== user.id) {
          return current;
        }

        const edited = { ...current.edited };
        if (trimmed === comment.text) {
          delete edited[commentId];
        } else {
          edited[commentId] = trimmed;
        }

        return { ...current, edited };
      });
    },
    [user]
  );

  const deleteComment = useCallback(
    (commentId: string) => {
      if (!user) {
        return;
      }

      setOverrides((current) => {
        const comment = findCommentWithOverrides(commentId, current);
        if (!comment || comment.userId !== user.id) {
          return current;
        }

        return {
          ...current,
          deleted: { ...current.deleted, [commentId]: true }
        };
      });
    },
    [user]
  );

  const getAuthoredCommentCount = useCallback(
    (userId: string) => countAddedCommentsByUser(overrides, userId),
    [overrides]
  );

  const value = useMemo(
    () => ({ getComments, addComment, updateComment, deleteComment, getAuthoredCommentCount }),
    [addComment, deleteComment, getAuthoredCommentCount, getComments, updateComment]
  );

  return (
    <PostCommentsContext.Provider value={value}>
      {children}
    </PostCommentsContext.Provider>
  );
}

export function usePostComments() {
  const context = useContext(PostCommentsContext);
  if (!context) {
    throw new Error("usePostComments must be used within PostCommentsProvider.");
  }
  return context;
}
