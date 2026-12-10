import { demoDiscoveryPosts, demoPosts, demoUsers } from "@/lib/demo-data";
import { SocialShell } from "@/components/social-shell";

export default function HomePage() {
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
        : post.id === "post-3"
          ? "long-form" as const
          : "text" as const,
    communityId: post.id === "post-3" ? "comm-3" : undefined,
    author: demoUsers.find((user) => user.id === post.authorId) ?? post.author
  }));

  return <SocialShell feed={timeline} />;
}
