import { CommunityDirectory } from "@/components/community-directory";
import { AppShell } from "@/components/social-shell";
import { PageAdRails } from "@/components/page-ad-rails";

export default function CommunitiesPage() {
  return (
    <AppShell>
      <PageAdRails>
        <div className="directory-page">
          <CommunityDirectory />
        </div>
      </PageAdRails>
    </AppShell>
  );
}
