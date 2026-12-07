import { AppShell } from "@/components/social-shell";
import { PromptExperience } from "@/components/prompt-experience";
import { PageAdRails } from "@/components/page-ad-rails";
import { getCurrentDailyPrompt } from "@/lib/daily-prompt";

export default function DailyPromptPage() {
  const prompt = getCurrentDailyPrompt();

  return (
    <AppShell>
      <PageAdRails>
        <div className="prompt-page">
          <PromptExperience prompt={prompt} />
        </div>
      </PageAdRails>
    </AppShell>
  );
}
