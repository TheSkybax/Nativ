import { AppShell } from "@/components/social-shell";
import { AccountSettingsSession } from "@/components/account-settings";
import { PageAdRails } from "@/components/page-ad-rails";

export default function SettingsPage() {
  return (
    <AppShell>
      <PageAdRails>
        <AccountSettingsSession />
      </PageAdRails>
    </AppShell>
  );
}
