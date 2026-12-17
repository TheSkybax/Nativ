import { AppShell } from "@/components/social-shell";
import { DailyPictureExperience } from "@/components/daily-picture-experience";
import { PageAdRails } from "@/components/page-ad-rails";

export default function DailyPicturePage() {
  return (
    <AppShell>
      <PageAdRails>
        <DailyPictureExperience />
      </PageAdRails>
    </AppShell>
  );
}
