export type PollVoter = {
  userId: string;
  displayName: string;
  avatar: string;
  /** ISO timestamp; newer votes appear first. */
  votedAt: string;
};

export type PostPollOption = {
  id: string;
  label: string;
  voters?: readonly PollVoter[];
};

export type PostPoll = {
  options: readonly PostPollOption[];
  allowMultiple?: boolean;
};

export const minPollOptions = 2;
export const maxPollOptionLength = 60;
/** Posts show this many options at first, and four more on each expansion. */
export const pollOptionPageSize = 4;
/** The most recent followed voters that fit next to one option. */
export const maxShownPollVoters = 3;

/** Explains what still stops a poll draft from being posted. */
export function getPollDraftError(labels: readonly string[]): string {
  const cleaned = labels.map((label) => label.trim()).filter(Boolean);
  if (cleaned.length < minPollOptions) {
    return `Add at least ${minPollOptions} poll options.`;
  }

  const lowered = cleaned.map((label) => label.toLowerCase());
  if (new Set(lowered).size !== lowered.length) {
    return "Poll options must be different.";
  }

  return "";
}

/** Turns the composer's text fields into poll data, or null when incomplete. */
export function buildPostPoll(
  labels: readonly string[],
  allowMultiple = false,
  previousPoll?: PostPoll
): PostPoll | null {
  if (getPollDraftError(labels)) {
    return null;
  }

  return {
    allowMultiple,
    options: labels
      .map((label) => label.trim())
      .filter(Boolean)
      .map((label, index) => {
        const previousOption = previousPoll?.options[index];
        const id = `poll-option-${index + 1}`;

        // Keep existing votes when an option label is unchanged.
        if (previousOption?.label === label && previousOption.voters?.length) {
          return { id, label, voters: previousOption.voters };
        }

        return { id, label };
      })
  };
}

export type PollAnswer = {
  votes: number[];
  selected: number[];
};

/** Seeded voters become the starting counts for each option. */
export function getInitialPollVotes(poll: PostPoll | undefined): number[] {
  return poll?.options.map((option) => option.voters?.length ?? 0) ?? [];
}

/**
 * Voters the viewer follows, newest first. Only the first few are shown; the
 * rest are counted so the row can show a "+x" chip.
 */
export function getFollowedPollVoters(
  voters: readonly PollVoter[] | undefined,
  followedUserIds: ReadonlySet<string>,
  limit = maxShownPollVoters
): { shown: PollVoter[]; extra: number } {
  const followed = (voters ?? [])
    .filter((voter) => followedUserIds.has(voter.userId))
    .sort((a, b) => Date.parse(b.votedAt) - Date.parse(a.votedAt));

  return {
    shown: followed.slice(0, limit),
    extra: Math.max(0, followed.length - limit)
  };
}

/**
 * Applies one click to a viewer's answer. Votes stay dense for every option,
 * so picking a later option first cannot leave holes that turn totals into NaN.
 * Clicking the selected answer again removes the viewer's vote.
 */
export function applyPollVote(
  answer: PollAnswer,
  index: number,
  allowMultiple: boolean,
  optionCount: number
): PollAnswer {
  if (index < 0 || index >= optionCount) {
    return answer;
  }

  const alreadySelected = answer.selected.includes(index);
  const votes = Array.from({ length: optionCount }, (_, optionIndex) => answer.votes[optionIndex] ?? 0);

  if (allowMultiple) {
    votes[index] = Math.max(0, votes[index] + (alreadySelected ? -1 : 1));
    return {
      votes,
      selected: alreadySelected
        ? answer.selected.filter((selectedIndex) => selectedIndex !== index)
        : [...answer.selected, index]
    };
  }

  if (alreadySelected) {
    votes[index] = Math.max(0, votes[index] - 1);
    return { votes, selected: [] };
  }

  for (const previous of answer.selected) {
    if (previous < optionCount) {
      votes[previous] = Math.max(0, votes[previous] - 1);
    }
  }
  votes[index] += 1;
  return { votes, selected: [index] };
}

/** The next page size when the poll is expanded, capped at the last option. */
export function getNextPollVisibleCount(visibleCount: number, totalOptions: number): number {
  return Math.min(visibleCount + pollOptionPageSize, totalOptions);
}

export type RankedPollOption = {
  option: PostPollOption;
  originalIndex: number;
  votes: number;
};

/**
 * Highest vote count first, so the most popular choices are easy to find.
 * Equal counts keep the order the author wrote instead of jumping around.
 */
export function getRankedPollOptions(
  options: readonly PostPollOption[],
  votes: readonly number[]
): RankedPollOption[] {
  return options
    .map((option, originalIndex) => ({ option, originalIndex, votes: votes[originalIndex] ?? 0 }))
    .sort((a, b) => b.votes - a.votes || a.originalIndex - b.originalIndex);
}

/** Rounds one option's share of the vote for the demo poll bars. */
export function getPollPercent(votes: number, total: number): number {
  if (votes <= 0 || total <= 0) {
    return 0;
  }

  return Math.round((votes / total) * 100);
}
