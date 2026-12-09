"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FeedPostCard } from "@/components/feed-post-card";
import { useFollow } from "@/components/follow-provider";
import { usePostMutations } from "@/components/post-mutations-provider";
import {
  resolveProfileQuery,
  type ProfileAccount,
  type ProfileRecord
} from "@/lib/demo-profiles";
import { canViewPostForViewer } from "@/lib/social-rules";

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
  const { resolvePost, isDeleted } = usePostMutations();

  if (requestedQuery?.trim() && !requested) {
    return (
      <section className="empty-state profile-missing" role="alert">
        <p className="eyebrow">Profile posts</p>
        <h1>Profile not found</h1>
        <p className="muted">
          That profile link doesn&apos;t match a demo account. Check the address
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

  const visiblePosts = profile.posts
    .map((post) => resolvePost(post))
    .filter((post) => !isDeleted(post.id))
    .filter((post) => canViewPostForViewer(post, viewer, followedUserIds));

  return (
    <div className="profile-page profile-posts-page">
      <section className="panel profile-posts-page-header">
        <Link
          className="back-link"
          href={`/profile?user=${encodeURIComponent(profile.account.id)}`}
        >
          ← Back to profile
        </Link>
        <p className="eyebrow">Profile posts</p>
        <h1>Posts by {profile.account.displayName}</h1>
        <p className="muted">
          {profile.account.posts.toLocaleString("en-US")} Posts
          {profile.account.posts !== visiblePosts.length ? (
            <> · {visiblePosts.length.toLocaleString("en-US")} shown</>
          ) : null}
        </p>
        {profile.account.posts !== visiblePosts.length ? (
          <p className="profile-post-sample muted">
            Post history is sampled in this prototype.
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
              canRepost={false}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">No posts are visible to you right now.</div>
      )}
    </div>
  );
}
