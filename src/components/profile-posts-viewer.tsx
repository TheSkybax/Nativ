"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FeedPostCard } from "@/components/feed-post-card";
import { PersonLink } from "@/components/person-link";
import { useFollow } from "@/components/follow-provider";
import { useBlocks } from "@/components/block-provider";
import { usePostMutations } from "@/components/post-mutations-provider";
import { getProfileHref } from "@/lib/profile-href";
import { hasDeletedPostInChain } from "@/lib/post-reposts";
import { getPostCommunityId } from "@/lib/post-community";
import {
  resolveProfileQuery,
  type ProfileAccount,
  type ProfileRecord
} from "@/lib/demo-profiles";
import { canAccessProfile, canViewPostForViewer, isPostFromBlockedUser } from "@/lib/social-rules";

export function ProfilePostsViewer({
  profiles,
  viewer
}: {
  profiles: ProfileRecord[];
  viewer: ProfileAccount;
}) {
  const searchParams = useSearchParams();
  const requestedQuery = searchParams.get("user");
  const requested = resolveProfileQuery(profiles, requestedQuery);
  const { followedUserIds } = useFollow();
  const { blockedPairs } = useBlocks();
  const { resolvePost, isDeleted, localPosts, repostPost } = usePostMutations();

  if (requestedQuery?.trim() && !requested) {
    return (
      <section className="empty-state profile-missing" role="alert">
        <p className="eyebrow">Profile posts</p>
        <h1>Profile not found</h1>
        <p className="muted">
          That profile link doesn&apos;t match a known account. Check the address
          or head back to your own profile.
        </p>
        <Link className="primary-action" href="/profile">
          Go to my profile
        </Link>
      </section>
    );
  }

  const profile =
    requested ??
    profiles.find((entry) => entry.account.id === viewer.id) ??
    profiles[0];

  if (!profile) {
    return null;
  }

  const isOwnerProfile = profile.account.id === viewer.id;
  if (!isOwnerProfile && !canAccessProfile(viewer.id, profile.account.id, blockedPairs)) {
    return (
      <div className="profile-page profile-posts-page">
        <section className="panel profile-blocked-panel" role="alert">
          <p className="eyebrow">Profile posts</p>
          <h1>Posts aren&apos;t available</h1>
          <p className="muted">
            You cannot see this account&apos;s posts right now.
          </p>
          <Link className="primary-action" href="/profile">
            Go to my profile
          </Link>
        </section>
      </div>
    );
  }

  const sourcePosts = (isOwnerProfile ? [...localPosts, ...profile.posts] : profile.posts)
    .filter((post) => !getPostCommunityId(post));
  const existingPosts = sourcePosts
    .map((post) => resolvePost(post))
    .filter((post) => !hasDeletedPostInChain(post, isDeleted))
    .filter((post) => !isPostFromBlockedUser(post, viewer.id, blockedPairs));
  const visiblePosts = existingPosts
    .filter((post) => canViewPostForViewer(post, viewer, followedUserIds));
  const totalPosts = existingPosts.length;

  return (
    <div className="profile-page profile-posts-page">
      <section className="panel profile-posts-page-header">
        <Link
          className="back-link"
          href={getProfileHref(profile.account.id)}
        >
          ← Back to profile
        </Link>
        <p className="eyebrow">Profile posts</p>
        <h1>Posts by <PersonLink userId={profile.account.id}>{profile.account.displayName}</PersonLink></h1>
        <p className="muted">
          {totalPosts.toLocaleString("en-US")} Posts
          {totalPosts !== visiblePosts.length ? (
            <> · {visiblePosts.length.toLocaleString("en-US")} shown</>
          ) : null}
        </p>
        {totalPosts !== visiblePosts.length ? (
          <p className="profile-post-sample muted">
            Some posts are only visible to followers or verified accounts.
          </p>
        ) : null}
      </section>

      {visiblePosts.length ? (
        <div className="feed-stack profile-posts-page-list">
          {visiblePosts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              viewerId={viewer.id}
              viewerVerificationType={viewer.verificationType ?? "standard"}
              canRepost={isOwnerProfile}
              onRepost={isOwnerProfile ? repostPost : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">No posts are visible to you right now.</div>
      )}
    </div>
  );
}
