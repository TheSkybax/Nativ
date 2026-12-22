"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState
} from "react";
import type { ReactNode } from "react";
import {
  getDemoLikersForComment,
  getDemoLikersForPost,
  isOwnLikeTarget,
  type LikeAccount
} from "@/lib/post-likes";
import { applyFounderGrantToActor } from "@/lib/founder-admin";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { useProfileAppearance } from "./profile-appearance-provider";
import { isBlockedPair } from "@/lib/social-rules";
import { useFounderGrantIds } from "./use-founder-grants";

type PostLikesContextValue = {
  getLikers: (postId: string) => readonly LikeAccount[];
  toggleLike: (postId: string, authorId: string) => void;
  getCommentLikers: (commentId: string) => readonly LikeAccount[];
  toggleCommentLike: (commentId: string, authorId: string) => void;
};

type LikeOverlayEntry = {
  liked: boolean;
  liker: LikeAccount;
};

type LikeOverlayState = Record<string, Record<string, LikeOverlayEntry>>;

const PostLikesContext = createContext<PostLikesContextValue | null>(null);

function getInitials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return value.slice(0, 2).toUpperCase() || "NA";
}

function createLikeEventId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function PostLikesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const founderGrantIds = useFounderGrantIds();
  const { blockedPairs } = useBlocks();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const viewerId = user?.id ?? null;
  // Toggles belong to the target, not the current viewer, so a like made in
  // this browser session is visible to other accounts and can notify the
  // owner of the post or comment.
  const [overlays, setOverlays] = useState<LikeOverlayState>({});
  // Seeded lists are generated once per account, so timestamps and order stay
  // stable while every copy of a post reads the same data.
  const seededCache = useMemo(() => new Map<string, LikeAccount[]>(), [viewerId]);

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

  const applyOverlays = useCallback(
    (key: string, seeded: readonly LikeAccount[]) => {
      const overlay = overlays[key];
      if (!overlay) {
        return seeded as LikeAccount[];
      }

      let likers = [...seeded];
      for (const entry of Object.values(overlay)) {
        if (entry.liked) {
          likers = [
            entry.liker,
            ...likers.filter((liker) => liker.userId !== entry.liker.userId)
          ];
        } else {
          likers = likers.filter((liker) => liker.userId !== entry.liker.userId);
        }
      }

      return likers;
    },
    [overlays]
  );

  const getLikers = useCallback(
    (postId: string) => {
      const key = `post:${postId}`;
      const likers = applyOverlays(
        key,
        getSeededLikers(key, postId, getDemoLikersForPost)
      );
      const visible = viewerId
        ? likers.filter(
            (liker) => !isBlockedPair(viewerId, liker.userId, blockedPairs)
          )
        : likers;
      if (!founderGrantIds.length) {
        return visible;
      }
      return visible.map((liker) =>
        applyFounderGrantToActor(liker, liker.userId, founderGrantIds)
      );
    },
    [applyOverlays, blockedPairs, founderGrantIds, getSeededLikers, viewerId]
  );

  const getCommentLikers = useCallback(
    (commentId: string) => {
      const key = `comment:${commentId}`;
      const likers = applyOverlays(
        key,
        getSeededLikers(key, commentId, getDemoLikersForComment)
      );
      const visible = viewerId
        ? likers.filter(
            (liker) => !isBlockedPair(viewerId, liker.userId, blockedPairs)
          )
        : likers;
      if (!founderGrantIds.length) {
        return visible;
      }
      return visible.map((liker) =>
        applyFounderGrantToActor(liker, liker.userId, founderGrantIds)
      );
    },
    [applyOverlays, blockedPairs, founderGrantIds, getSeededLikers, viewerId]
  );

  const toggleTarget = useCallback(
    (key: string, authorId: string) => {
      // The like control opens the sign-in gate for guests; likes must never
      // be recorded without a session, and nobody can like their own content.
      if (!user || isOwnLikeTarget(user.id, authorId)) {
        return;
      }

      if (isBlockedPair(user.id, authorId, blockedPairs)) {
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
        likedAt: new Date().toISOString(),
        eventId: createLikeEventId()
      };

      setOverlays((current) => {
        const targetEntries = current[key] ?? {};
        const liked = !targetEntries[user.id]?.liked;
        return {
          ...current,
          [key]: {
            ...targetEntries,
            [user.id]: { liked, liker: viewerLiker }
          }
        };
      });
    },
    [blockedPairs, profileDisplayName, user]
  );

  const toggleLike = useCallback(
    (postId: string, authorId: string) =>
      toggleTarget(`post:${postId}`, authorId),
    [toggleTarget]
  );

  const toggleCommentLike = useCallback(
    (commentId: string, authorId: string) =>
      toggleTarget(`comment:${commentId}`, authorId),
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
