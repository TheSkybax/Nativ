import { Suspense } from "react";
import { CommunitySpaceFromQuery } from "@/components/community-space-from-query";
import { AppShell } from "@/components/social-shell";
import { PageAdRails } from "@/components/page-ad-rails";

function LoadingCommunity() {
  return (
    <div className="community-space-page">
      <section className="panel community-missing-panel">
        <p className="muted">Loading community…</p>
      </section>
    </div>
  );
}

export default function CommunityViewPage() {
  return (
    <AppShell>
      <PageAdRails>
        <Suspense fallback={<LoadingCommunity />}>
          <CommunitySpaceFromQuery />
        </Suspense>
      </PageAdRails>
    </AppShell>
  );
}
