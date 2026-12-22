import { AppShell } from "@/components/social-shell";
import { ModeratorSession } from "@/components/moderator-session";
import { PageAdRails } from "@/components/page-ad-rails";

export default function ModeratorRoute() {
  return (
    <AppShell>
      <PageAdRails>
        <ModeratorSession />
      </PageAdRails>
    </AppShell>
  );
}
