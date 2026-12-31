"use client";

import { useState } from "react";
import { BadgeIcon } from "./badge-icon";
import {
  formatBadgeProgress,
  getBadgeRewardLabels,
  type BadgeCategory,
  type ProfileBadgeProgress
} from "../lib/personalization";

const badgeCategoryOrder: readonly BadgeCategory[] = [
  "membership",
  "posting",
  "conversation",
  "community",
  "prompt",
  "founder",
  "subscription"
];

const badgeCategoryLabels: Record<BadgeCategory, string> = {
  membership: "Membership",
  posting: "Posting",
  conversation: "Conversations",
  community: "Community",
  prompt: "Daily Picture",
  founder: "Founder",
  subscription: "Subscription"
};

/**
 * Badge rules grouped by category. Each row states the exact rule, tied
 * rewards, and rule notes. Founder entries show as Unlocked; locked entries,
 * when present, show measurable progress.
 */
export function ProfileBadgeUnlockList({ entries }: { entries: readonly ProfileBadgeProgress[] }) {
  return (
    <div className="badge-unlock-guide" id="profile-badge-unlock-guide">
      {badgeCategoryOrder.map((category) => {
        const groupEntries = entries.filter((entry) => entry.badge.category === category);
        if (groupEntries.length === 0) {
          return null;
        }

        return (
          <div className="badge-unlock-group" key={category}>
            <h3>{badgeCategoryLabels[category]}</h3>
            <ul className="badge-unlock-list">
              {groupEntries.map((entry) => {
                const progressLabel = formatBadgeProgress(entry);
                const rewardLabels = getBadgeRewardLabels(entry.badge.slug);
                return (
                  <li className="badge-unlock-item" key={entry.badge.slug}>
                    <BadgeIcon icon={entry.badge.icon} category={entry.badge.category} />
                    <div className="badge-unlock-copy">
                      <strong>{entry.badge.label}</strong>
                      <span>{entry.badge.requirement}</span>
                      {rewardLabels.length > 0 ? (
                        <span className="badge-unlock-reward">Reward: {rewardLabels.join(" · ")}</span>
                      ) : null}
                      {entry.note ? <span className="badge-unlock-note">{entry.note}</span> : null}
                    </div>
                    {entry.earned ? (
                      <span className="badge-unlock-progress">Unlocked</span>
                    ) : progressLabel ? (
                      <span className="badge-unlock-progress">{progressLabel}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Founder-only guide to every badge rule. It starts closed so the profile card
 * stays short, and opens to the full list of rules and rewards. Other accounts
 * receive no entries, so unlock requirements stay secret.
 */
export function ProfileBadgeGuide({ entries }: { entries: readonly ProfileBadgeProgress[] }) {
  const [open, setOpen] = useState(false);

  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="profile-badge-guide">
      <button
        className="text-button badge-guide-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="profile-badge-unlock-guide"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Hide badge rules" : `Badge rules (${entries.length})`}
      </button>
      {open ? <ProfileBadgeUnlockList entries={entries} /> : null}
    </div>
  );
}
