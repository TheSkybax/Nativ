import { SocialShell } from "@/components/social-shell";
import { demoBlocks, demoDiscoveryPosts, demoFollowing, demoPosts, demoUsers, getDemoPrimaryBadge } from "@/lib/demo-data";
import { buildDiscoveryFeed } from "@/lib/discovery-rules";

export default function DiscoveryPage() {
  const viewer = {
    id: "user-1",
    verified: true,
    interests: ["community", "calm-internet", "design", "healthy-routines"]
  };

  // Rank on the posts' own topics so the cards show the topics they were
  // tagged with, not labels invented for ranking.
  const rankedPosts = buildDiscoveryFeed(
    [...demoPosts, ...demoDiscoveryPosts],
    viewer,
    {
      followed: demoFollowing,
      blocks: demoBlocks,
      limit: 6
    }
  );

  // `demoDiscoveryPosts` carries its own authors (user-4..6 are not in
  // `demoUsers`), so only fill in authors the demo user list knows.
  const posts = rankedPosts.map((post) => ({
    ...post,
    author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
  }));

  return (
    <SocialShell
      viewer={{ id: viewer.id, username: "calvinm", displayName: "Calvin M.", verified: viewer.verified, verificationType: "founder", badge: getDemoPrimaryBadge(viewer.id) }}
      feed={posts}
      mode="discovery"
    />
  );
}
