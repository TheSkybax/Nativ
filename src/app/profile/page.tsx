import { Suspense } from "react";
import { AppShell } from "@/components/social-shell";
import { ProfileSession } from "@/components/profile-session";
import { PageAdRails } from "@/components/page-ad-rails";
import { demoProfiles } from "@/lib/demo-profiles";
import { isDeveloperCosmeticsPreviewEnabled } from "@/lib/personalization";

export default function ProfilePage() {
  const developerCosmeticsPreview = isDeveloperCosmeticsPreviewEnabled(
    process.env.NODE_ENV,
    process.env.NATIV_PROFILE_COSMETICS_PREVIEW
  );

  return (
    <AppShell>
      <PageAdRails>
        <Suspense fallback={null}>
          <ProfileSession
            profiles={demoProfiles}
            developerCosmeticsPreview={developerCosmeticsPreview}
          />
        </Suspense>
      </PageAdRails>
    </AppShell>
  );
}
