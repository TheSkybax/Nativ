"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { demoDiscoveryPosts, demoPosts, demoUsers } from "@/lib/demo-data";
import { SocialShell } from "@/components/social-shell";

/**
 * The Following feed is for signed-in members. A visitor with no session
 * lands on the sign-up page, where "Look Around First" opens Discovery.
 */
export default function HomePage() {
  const router = useRouter();
  const { user, ready } = useAuth();

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?new=1");
    }
  }, [ready, router, user]);

  if (!ready || !user) {
    return null;
  }

  // Pass every demo post: SocialShell keeps only the viewer and the accounts
  // they follow. A followed discovery account therefore appears here as soon
  // as the follow is made, without a reload.
  const timeline = [...demoPosts, ...demoDiscoveryPosts].map((post) => ({
    ...post,
    text: post.text ?? "",
    contentType: "poll" in post
      ? "poll" as const
      : post.id === "post-2"
        ? "photo" as const
        : "text" as const,
    author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
  }));

  return <SocialShell feed={timeline} />;
}
