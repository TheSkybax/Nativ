import { Suspense } from "react";
import { AppShell } from "@/components/social-shell";
import { PageAdRails } from "@/components/page-ad-rails";
import { PostLinkViewer } from "@/components/post-link-viewer";

export default function PostPage() {
  return (
    <AppShell>
      <PageAdRails>
        <Suspense fallback={null}>
          <PostLinkViewer />
        </Suspense>
      </PageAdRails>
    </AppShell>
  );
}
