import { AppShell } from "@/components/social-shell";
import { CommunityCreateForm } from "@/components/community-create-form";
import { MemberGate } from "@/components/member-gate";

export default function NewCommunityPage() {
  return (
    <AppShell>
      <main className="community-create-page">
        <MemberGate
          title="Sign in to start a community"
          description="Starting a community is a member action. Sign in locally to create a space; no server account is created."
        >
          <CommunityCreateForm />
        </MemberGate>
      </main>
    </AppShell>
  );
}
