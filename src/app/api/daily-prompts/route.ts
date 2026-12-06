export const dynamic = "force-static";

import { NextResponse } from "next/server";
import { getCurrentDailyPrompt, getPromptAchievement, recordPromptParticipation } from "@/lib/daily-prompt";

export async function GET() {
  // Use the same prompt as the page, so the API and the UI cannot disagree.
  const prompt = getCurrentDailyPrompt();
  const history = [
    { userId: "user-1", date: "2026-08-10" },
    { userId: "user-1", date: "2026-08-18" }
  ];

  // Judge the achievement on the participation that includes today's answer.
  const participation = recordPromptParticipation(history, "user-1", prompt.date);

  return NextResponse.json({
    prompt,
    participation,
    achievement: getPromptAchievement(participation, "user-1")
  });
}
