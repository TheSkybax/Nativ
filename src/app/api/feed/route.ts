export const dynamic = "force-static";

import { NextResponse } from "next/server";
import { demoBlocks, demoFollowing, demoPosts } from "@/lib/demo-data";
import { buildDiscoveryFeed } from "@/lib/discovery-rules";
import { getDemoCommentCount } from "@/lib/post-comments";
import { getDemoLikeCount } from "@/lib/post-likes";
import { getChronologicalFollowingFeed } from "@/lib/social-rules";

export async function GET() {
  const viewer = { id: "user-1", verified: true };

  const following = getChronologicalFollowingFeed(demoPosts, {
    viewerId: viewer.id,
    followed: demoFollowing,
    blocks: demoBlocks,
    viewerVerified: viewer.verified
  });

  const engagement = Object.fromEntries(
    demoPosts.map((post) => [
      post.id,
      {
        likes: getDemoLikeCount(post.id),
        comments: getDemoCommentCount(post.id)
      }
    ])
  );
  const discovery = buildDiscoveryFeed(
    demoPosts,
    { id: viewer.id, verified: viewer.verified },
    {
      followed: demoFollowing,
      blocks: demoBlocks,
      limit: 4,
      engagement
    }
  );

  return NextResponse.json({
    viewer,
    following,
    discovery
  });
}
