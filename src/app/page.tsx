import type { Metadata } from "next";
import { demoPosts, demoUsers } from "@/lib/demo-data";
import { SocialShell } from "@/components/social-shell";

export const metadata: Metadata = {
  twitter: {
    creator: "@skybax14"
  }
};

export default function HomePage() {
  // Pass the full demo pool: SocialShell applies the signed-in viewer and their
  // live follow graph, so a newly followed account's followers-only post can
  // reach the feed instead of being removed by the founder's seed server-side.
  const timeline = demoPosts.map((post) => ({
    ...post,
    text: post.text ?? "",
    contentType: post.id === "post-2" ? "photo" as const : post.id === "post-3" ? "long-form" as const : "text" as const,
    communityId: post.id === "post-3" ? "comm-3" : undefined,
    author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
  }));

  return <SocialShell feed={timeline} />;
}
