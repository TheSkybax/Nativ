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
  getDemoLikersForComment,
  getDemoLikersForPost,
  isOwnLikeTarget,
  toggleLiker,
  type LikeAccount
} from "@/lib/post-likes";
import { useAuth } from "./auth-provider";
import { useProfileAppearance } from "./profile-appearance-provider";

type PostLikesContextValue = {
  getLikers: (postId: string) => readonly LikeAccount[];
  toggleLike: (postId: string, authorId: string) => void;
  getCommentLikers: (commentId: string) => readonly LikeAccount[];
  toggleCommentLike: (commentId: string, authorId: string) => void;
};

const PostLikesContext = createContext<PostLikesContextValue | null>(null);

function getInitials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return value.slice(0, 2).toUpperCase() || "NA";
}

export function PostLikesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const viewerId = user?.id ?? null;
  const [likeState, setLikeState] = useState<{
    viewerId: string | null;
    overrides: Record<string, LikeAccount[]>;
  }>(() => ({ viewerId, overrides: {} }));
  // Seeded lists are generated once per account, so timestamps and order stay
  // stable while every copy of a post reads the same data.
  const seededCache = useMemo(() => new Map<string, LikeAccount[]>(), [viewerId]);
  const overrides = likeState.viewerId === viewerId ? likeState.overrides : {};

  useEffect(() => {
    setLikeState((current) =>
      current.viewerId === viewerId
        ? current
        : { viewerId, overrides: {} }
    );
  }, [viewerId]);

  const getSeededLikers = useCallback(
    (key: string, id: string, seed: (id: string) => LikeAccount[]) => {
      const cached = seededCache.get(key);
      if (cached) {
        return cached;
      }

      const seeded = seed(id).filter((liker) => liker.userId !== viewerId);
      seededCache.set(key, seeded);
      return seeded;
    },
    [seededCache, viewerId]
  );

  const getLikers = useCallback(
    (postId: string) =>
      overrides[`post:${postId}`] ??
      getSeededLikers(`post:${postId}`, postId, getDemoLikersForPost),
    [getSeededLikers, overrides]
  );

  const getCommentLikers = useCallback(
    (commentId: string) =>
      overrides[`comment:${commentId}`] ??
      getSeededLikers(`comment:${commentId}`, commentId, getDemoLikersForComment),
    [getSeededLikers, overrides]
  );

  const toggleTarget = useCallback(
    (
      key: string,
      id: string,
      authorId: string,
      seed: (id: string) => LikeAccount[]
    ) => {
      // The like control opens the sign-in gate for guests; likes must never
      // be recorded without a session, and nobody can like their own content.
      if (!user || isOwnLikeTarget(user.id, authorId)) {
        return;
      }

      const displayName =
        profileDisplayName ?? user.displayName ?? user.username;
      const viewerLiker: LikeAccount = {
        userId: user.id,
        displayName,
        username: user.username,
        avatar: user.avatar ?? getInitials(displayName),
        verified: user.verified,
        verificationType: user.verificationType,
        likedAt: new Date().toISOString()
      };

      setLikeState((current) => {
        const currentOverrides =
          current.viewerId === viewerId ? current.overrides : {};
        const likers =
          currentOverrides[key] ?? getSeededLikers(key, id, seed);

        return {
          viewerId,
          overrides: {
            ...currentOverrides,
            [key]: toggleLiker(likers, viewerLiker)
          }
        };
      });
    },
    [getSeededLikers, profileDisplayName, user, viewerId]
  );

  const toggleLike = useCallback(
    (postId: string, authorId: string) =>
      toggleTarget(`post:${postId}`, postId, authorId, getDemoLikersForPost),
    [toggleTarget]
  );

  const toggleCommentLike = useCallback(
    (commentId: string, authorId: string) =>
      toggleTarget(
        `comment:${commentId}`,
        commentId,
        authorId,
        getDemoLikersForComment
      ),
    [toggleTarget]
  );

  const value = useMemo(
    () => ({ getLikers, toggleLike, getCommentLikers, toggleCommentLike }),
    [getCommentLikers, getLikers, toggleCommentLike, toggleLike]
  );

  return (
    <PostLikesContext.Provider value={value}>
      {children}
    </PostLikesContext.Provider>
  );
}

export function usePostLikes() {
  const context = useContext(PostLikesContext);
  if (!context) {
    throw new Error("usePostLikes must be used within PostLikesProvider.");
  }
  return context;
}
