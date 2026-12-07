"use client";

import { useMemo } from "react";
import { useAuth } from "@/components/auth-provider";
import { useFollow } from "@/components/follow-provider";
import { SocialShell } from "@/components/social-shell";
import { demoBlocks, demoDiscoveryPosts, demoPosts, demoUsers } from "@/lib/demo-data";
import { buildDiscoveryFeed } from "@/lib/discovery-rules";

const demoInterests = ["community", "calm-internet", "design", "healthy-routines"];

// Signed-out visitors still get a ranked discovery feed, just without the
// verified viewer's access to verified-only posts.
const anonymousViewer = {
  id: "anonymous-visitor",
  verified: false,
  interests: demoInterests
};

export default function DiscoveryPage() {
  const { user } = useAuth();
  const { followedUserIds } = useFollow();
  const viewer = user ?? anonymousViewer;

  const posts = useMemo(() => {
    const rankedPosts = buildDiscoveryFeed(
      [...demoPosts, ...demoDiscoveryPosts],
      { id: viewer.id, verified: viewer.verified, interests: demoInterests },
      {
        followed: followedUserIds,
        blocks: demoBlocks,
        limit: 6
      }
    );

    // The discovery fixtures carry their own author snapshots; replace them
    // with the canonical demo user record when one exists.
    return rankedPosts.map((post) => ({
      ...post,
      author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
    }));
  }, [followedUserIds, viewer.id, viewer.verified]);

  return <SocialShell feed={posts} mode="discovery" />;
}
