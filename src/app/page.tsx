import { demoBlocks, demoFollowing, demoPosts, demoUsers, getDemoPrimaryBadge } from "@/lib/demo-data";
import { getChronologicalFollowingFeed } from "@/lib/social-rules";
import { SocialShell } from "@/components/social-shell";

export default function HomePage() {
  const viewer = {
    id: "user-1",
    username: "calvinm",
    displayName: "Calvin M.",
    verified: true,
    verificationType: "founder" as const,
    badge: getDemoPrimaryBadge("user-1")
  };

  const feed = getChronologicalFollowingFeed(demoPosts, {
    viewerId: viewer.id,
    followed: demoFollowing,
    blocks: demoBlocks,
    viewerVerified: viewer.verified
  });

  const communityHighlights = [
    "Calm Communities",
    "Verified Circle",
    "Makers Lab"
  ];

  const timeline = feed.map((post) => ({
    ...post,
    text: post.text ?? "",
    contentType: post.id === "post-2" ? "photo" as const : post.id === "post-3" ? "long-form" as const : "text" as const,
    communityId: post.id === "post-3" ? "comm-3" : undefined,
    author: demoUsers.find((user) => user.id === post.authorId)
  }));

  return <SocialShell viewer={viewer} feed={timeline} followedUserIds={demoFollowing} />;
}
