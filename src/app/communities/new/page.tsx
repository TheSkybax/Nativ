import Link from "next/link";
import { AppShell } from "@/components/social-shell";
import { MemberGate } from "@/components/member-gate";

export default function NewCommunityPage() {
  return (
    <AppShell>
      <main className="community-create-page">
        <MemberGate
          title="Sign in to start a community"
          description="Starting a community is a member action. Sign in locally to draft a space; no server account is created."
        >
          <section className="panel community-create-panel">
            <Link className="back-link" href="/communities">← Communities</Link>
            <p className="eyebrow">Create a space</p>
            <h1>Start a community</h1>
            <p className="muted">Community creation will connect to account and moderation settings once the backend workflow is available.</p>
            <label>Community name<input placeholder="Name your community" /></label>
            <label>Description<textarea placeholder="What is this space about?" rows={4} /></label>
            <button className="primary-action" type="button">Save draft</button>
          </section>
        </MemberGate>
      </main>
    </AppShell>
  );
}
