import { Suspense } from "react";
import { AppShell } from "@/components/social-shell";
import { PageAdRails } from "@/components/page-ad-rails";
import { ProfilePostsSession } from "@/components/profile-posts-session";
import { demoProfiles } from "@/lib/demo-profiles";

export default function ProfilePostsPage() {
  return (
    <AppShell>
      <PageAdRails>
        <Suspense fallback={null}>
          <ProfilePostsSession profiles={demoProfiles} />
        </Suspense>
      </PageAdRails>
    </AppShell>
  );
}
