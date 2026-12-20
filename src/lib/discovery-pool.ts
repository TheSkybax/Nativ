import { demoDiscoveryPosts, demoPosts, demoUsers } from "./demo-data";
import { extraDiscoveryPosts } from "./discovery-seed-posts";
import type { DiscoveryPost, DiscoveryViewer, PostEngagement } from "./discovery-rules";
import { getDemoCommentCount } from "./post-comments";
import { getDemoLikeCount } from "./post-likes";

export const publicDiscoveryViewer: DiscoveryViewer = {
  id: "discovery-public-viewer",
  verified: true
};

/**
 * The finite demo pool behind Discovery. Static pages are pre-built from this
 * list, so adding more posts here adds more pages automatically.
 */
export const discoveryPool: DiscoveryPost[] = [
  ...demoPosts,
  ...demoDiscoveryPosts,
  ...extraDiscoveryPosts
].map((post) => ({
  ...post,
  contentType: "poll" in post
    ? ("poll" as const)
    : post.id === "post-2"
      ? ("photo" as const)
      : ("text" as const),
  author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
}));

export function getDiscoveryPoolEngagement(): Record<string, PostEngagement> {
  return Object.fromEntries(
    discoveryPool.map((post) => [
      post.id,
      {
        likes: getDemoLikeCount(post.id),
        comments: getDemoCommentCount(post.id)
      }
    ])
  );
}

/**
 * Public pages include every non-ad post for an audience that can see all
 * audience types. Each viewer's client then applies their own access rules
 * while keeping the global trending order.
 */
export function getPublicDiscoveryOptions() {
  return {
    followed: new Set(discoveryPool.map((post) => post.authorId)),
    engagement: getDiscoveryPoolEngagement()
  };
}
