"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  getDemoCommentsForPost,
  type PostComment
} from "@/lib/post-comments";

type PostCommentsContextValue = {
  getComments: (postId: string) => readonly PostComment[];
  addComment: (postId: string, comment: PostComment) => void;
};

const PostCommentsContext = createContext<PostCommentsContextValue | null>(null);

export function PostCommentsProvider({ children }: { children: ReactNode }) {
  const [addedComments, setAddedComments] = useState<Record<string, PostComment[]>>({});

  const getComments = useCallback(
    (postId: string) => {
      const seeded = getDemoCommentsForPost(postId);
      const added = addedComments[postId];
      return added?.length ? [...seeded, ...added] : seeded;
    },
    [addedComments]
  );

  const addComment = useCallback((postId: string, comment: PostComment) => {
    setAddedComments((current) => ({
      ...current,
      [postId]: [...(current[postId] ?? []), comment]
    }));
  }, []);

  const value = useMemo(
    () => ({ getComments, addComment }),
    [addComment, getComments]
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
