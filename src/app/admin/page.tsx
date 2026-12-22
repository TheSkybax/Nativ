import { AppShell } from "@/components/social-shell";
import { FounderAdminSession } from "@/components/founder-admin-session";
import { PageAdRails } from "@/components/page-ad-rails";

export default function FounderAdminRoute() {
  return (
    <AppShell>
      <PageAdRails>
        <FounderAdminSession />
      </PageAdRails>
    </AppShell>
  );
}
