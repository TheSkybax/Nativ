export const dynamic = "force-static";

import { NextResponse } from "next/server";
import { demoBlocks, demoFollowing, demoPosts } from "@/lib/demo-data";
import { buildDiscoveryFeed } from "@/lib/discovery-rules";
import { getChronologicalFollowingFeed } from "@/lib/social-rules";

export async function GET() {
  const viewer = { id: "user-1", verified: true };

  const following = getChronologicalFollowingFeed(demoPosts, {
    viewerId: viewer.id,
    followed: demoFollowing,
    blocks: demoBlocks,
    viewerVerified: viewer.verified
  });

  const discovery = buildDiscoveryFeed(
    demoPosts,
    {
      id: viewer.id,
      verified: viewer.verified,
      interests: ["community", "calm-internet", "design", "healthy-routines"]
    },
    {
      followed: demoFollowing,
      blocks: demoBlocks,
      limit: 4
    }
  );

  return NextResponse.json({
    viewer,
    following,
    discovery
  });
}
