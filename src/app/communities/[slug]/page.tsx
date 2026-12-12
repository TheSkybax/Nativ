import { CommunitySpace } from "@/components/community-space";
import { AppShell } from "@/components/social-shell";
import { PageAdRails } from "@/components/page-ad-rails";
import { demoCommunities } from "@/lib/communities";

export function generateStaticParams() {
  return demoCommunities.map((community) => ({ slug: community.slug }));
}

export default async function CommunityPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <AppShell>
      <PageAdRails>
        <CommunitySpace slug={slug} />
      </PageAdRails>
    </AppShell>
  );
}
