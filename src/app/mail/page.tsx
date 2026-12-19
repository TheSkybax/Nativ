import { AppShell } from "@/components/social-shell";
import { MailSession } from "@/components/mail-page";
import { PageAdRails } from "@/components/page-ad-rails";

export default function MailPage() {
  return (
    <AppShell>
      <PageAdRails>
        <MailSession />
      </PageAdRails>
    </AppShell>
  );
}
