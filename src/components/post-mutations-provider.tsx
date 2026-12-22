"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from "react";
import type { ReactNode } from "react";
import {
  addRepostPost,
  canRepostPost,
  getPostAudience,
  referencesPost,
  sanitizePostUpdate,
  type RepostContent
} from "@/lib/post-reposts";
import { createPostMutationState, postMutationReducer } from "@/lib/post-mutations";
import { applyFounderGrantToActor } from "@/lib/founder-admin";
import { useAuth } from "./auth-provider";
import type { FeedPost } from "./feed-post-card";
import { useProfileAppearance } from "./profile-appearance-provider";
import { useFounderGrantIds } from "./use-founder-grants";

type LocalPostsState = {
  ownerId: string | null;
  posts: FeedPost[];
};

type PostMutationContextValue = {
  localPosts: FeedPost[];
  addPost: (post: FeedPost) => void;
  repostPost: (originalPost: FeedPost, content?: RepostContent) => void;
  resolvePost: (post: FeedPost) => FeedPost;
  isDeleted: (id: string) => boolean;
  updatePost: (id: string, changes: Partial<FeedPost>) => void;
  deletePost: (id: string) => void;
};

const PostMutationContext = createContext<PostMutationContextValue | null>(null);
const EMPTY_LOCAL_POSTS: FeedPost[] = [];

export function PostMutationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const founderGrantIds = useFounderGrantIds();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const viewerId = user?.id ?? null;
  const [state, dispatch] = useReducer(
    postMutationReducer<FeedPost>,
    undefined,
    createPostMutationState<FeedPost>
  );
  const [localPostsState, setLocalPostsState] = useState<LocalPostsState>({
    ownerId: null,
    posts: []
  });

  // Draft posts and reposts belong to the account that made them.
  useEffect(() => {
    setLocalPostsState((current) =>
      current.ownerId === viewerId && current.posts.length === 0
        ? current
        : { ownerId: viewerId, posts: [] }
    );
  }, [viewerId]);

  const localPosts = localPostsState.ownerId === viewerId
    ? localPostsState.posts
    : EMPTY_LOCAL_POSTS;

  const addPost = useCallback((post: FeedPost) => {
    if (!user || post.authorId !== user.id) {
      return;
    }

    setLocalPostsState((current) => {
      const posts = current.ownerId === user.id ? current.posts : [];
      return { ownerId: user.id, posts: [post, ...posts] };
    });
  }, [user]);

  const repostPost = useCallback((originalPost: FeedPost, content?: RepostContent) => {
    if (!user || !canRepostPost(originalPost, user.id)) {
      return;
    }

    const actor = {
      id: user.id,
      displayName: profileDisplayName ?? user.displayName ?? user.username ?? "You",
      avatar: user.avatar ?? "NA",
      verified: user.verified,
      verificationType: user.verificationType
    };

    setLocalPostsState((current) => {
      const posts = current.ownerId === user.id ? current.posts : [];
      const nextPosts = addRepostPost(posts, originalPost, actor, Date.now(), content);
      if (nextPosts === posts && current.ownerId === user.id) {
        return current;
      }
      return { ownerId: user.id, posts: nextPosts };
    });
  }, [profileDisplayName, user]);

  const resolvePost = useCallback((post: FeedPost): FeedPost => {
    const updated = { ...post, ...state.updates[post.id] };
    const withAuthor =
      updated.author && founderGrantIds.length
        ? {
            ...updated,
            author: applyFounderGrantToActor(
              updated.author,
              updated.authorId,
              founderGrantIds
            )
          }
        : updated;
    const withSeals =
      withAuthor.repostedBy && founderGrantIds.length
        ? {
            ...withAuthor,
            repostedBy: applyFounderGrantToActor(
              withAuthor.repostedBy,
              withAuthor.repostedBy.id,
              founderGrantIds
            )
          }
        : withAuthor;
    if (!post.originalPost) {
      return withSeals;
    }

    const originalPost = resolvePost(post.originalPost);
    // Reposts stay locked to the original poster's current audience.
    return { ...withSeals, originalPost, visibility: getPostAudience(originalPost) };
  }, [founderGrantIds, state.updates]);

  const isDeleted = useCallback((id: string) => state.deletedIds.includes(id), [state.deletedIds]);
  const updatePost = useCallback((id: string, changes: Partial<FeedPost>) => {
    const target = localPosts.find((post) => post.id === id);
    dispatch({ type: "update", id, changes: sanitizePostUpdate(target, changes) });
  }, [localPosts]);
  const deletePost = useCallback((id: string) => {
    dispatch({ type: "delete", id });
    setLocalPostsState((current) => {
      if (!current.posts.some((post) => post.id === id || referencesPost(post, id))) {
        return current;
      }
      return {
        ...current,
        posts: current.posts.filter((post) => post.id !== id && !referencesPost(post, id))
      };
    });
  }, []);

  const value = useMemo(
    () => ({
      localPosts,
      addPost,
      repostPost,
      resolvePost,
      isDeleted,
      updatePost,
      deletePost
    }),
    [addPost, deletePost, isDeleted, localPosts, repostPost, resolvePost, updatePost]
  );

  return <PostMutationContext.Provider value={value}>{children}</PostMutationContext.Provider>;
}

export function usePostMutations() {
  const context = useContext(PostMutationContext);
  if (!context) {
    throw new Error("usePostMutations must be used within PostMutationsProvider.");
  }
  return context;
}
