import { describe, expect, it } from "vitest";
import {
  applyPollVote,
  buildPostPoll,
  getFollowedPollVoters,
  getInitialPollVotes,
  getNextPollVisibleCount,
  getRankedPollOptions,
  getPollDraftError,
  getPollPercent,
  pollOptionPageSize
} from "./post-poll";

describe("poll drafts", () => {
  it("needs two filled options", () => {
    expect(getPollDraftError(["", "One"])).toBe("Add at least 2 poll options.");
    expect(getPollDraftError(["One", "Two"])).toBe("");
  });

  it("rejects duplicate options after trimming", () => {
    expect(getPollDraftError(["Movie", " movie "])).toBe("Poll options must be different.");
  });

  it("builds options with stable ids and no blank labels", () => {
    expect(buildPostPoll([" Movie ", "", "Walk"])).toEqual({
      allowMultiple: false,
      options: [
        { id: "poll-option-1", label: "Movie" },
        { id: "poll-option-2", label: "Walk" }
      ]
    });
  });

  it("keeps every option, with no four-option cap", () => {
    const labels = ["One", "Two", "Three", "Four", "Five", "Six"];
    expect(buildPostPoll(labels)?.options).toHaveLength(6);
    expect(buildPostPoll(labels)?.options.at(-1)).toEqual({ id: "poll-option-6", label: "Six" });
  });

  it("records the multiple-choice setting", () => {
    expect(buildPostPoll(["One", "Two"], true)?.allowMultiple).toBe(true);
    expect(buildPostPoll(["One", "Two"])?.allowMultiple).toBe(false);
  });

  it("returns null for an incomplete poll", () => {
    expect(buildPostPoll(["Only one"])).toBeNull();
  });

  it("keeps voters for unchanged options and drops them for changed ones", () => {
    const voters = [
      { userId: "u1", displayName: "One", avatar: "O1", votedAt: "2024-01-01T09:00:00Z" }
    ];
    const previous = {
      allowMultiple: false,
      options: [
        { id: "poll-option-1", label: "One", voters },
        { id: "poll-option-2", label: "Two", voters }
      ]
    };

    const updated = buildPostPoll(["One", "Changed"], false, previous);
    expect(updated?.options[0]).toEqual({ id: "poll-option-1", label: "One", voters });
    expect(updated?.options[1]).toEqual({ id: "poll-option-2", label: "Changed" });
  });
});

describe("poll answers", () => {
  it("keeps votes dense when a later option is picked first", () => {
    const first = applyPollVote({ votes: [], selected: [] }, 4, false, 5);
    expect(first.votes).toEqual([0, 0, 0, 0, 1]);

    const moved = applyPollVote(first, 1, false, 5);
    expect(moved.votes).toEqual([0, 1, 0, 0, 0]);
    expect(moved.selected).toEqual([1]);
    expect(moved.votes.reduce((total, count) => total + count, 0)).toBe(1);
  });

  it("adds and removes multiple choices", () => {
    const first = applyPollVote({ votes: [], selected: [] }, 0, true, 4);
    const second = applyPollVote(first, 2, true, 4);
    expect(second).toEqual({ votes: [1, 0, 1, 0], selected: [0, 2] });

    const removed = applyPollVote(second, 0, true, 4);
    expect(removed).toEqual({ votes: [0, 0, 1, 0], selected: [2] });
  });

  it("removes a single choice when it is picked again", () => {
    const voted = applyPollVote({ votes: [3, 0], selected: [] }, 1, false, 2);
    expect(voted).toEqual({ votes: [3, 1], selected: [1] });

    expect(applyPollVote(voted, 1, false, 2)).toEqual({ votes: [3, 0], selected: [] });
  });

  it("ignores a vote outside the option list", () => {
    const answer = { votes: [0, 1], selected: [1] };
    expect(applyPollVote(answer, 2, false, 2)).toBe(answer);
  });
});

describe("poll paging", () => {
  it("shows four options at a time and stops at the last one", () => {
    expect(pollOptionPageSize).toBe(4);
    expect(getNextPollVisibleCount(4, 9)).toBe(8);
    expect(getNextPollVisibleCount(8, 9)).toBe(9);
    expect(getNextPollVisibleCount(4, 5)).toBe(5);
  });
});

describe("poll voters", () => {
  const voters = [
    { userId: "u1", displayName: "One", avatar: "O1", votedAt: "2024-01-01T09:00:00Z" },
    { userId: "u2", displayName: "Two", avatar: "T2", votedAt: "2024-01-01T11:00:00Z" },
    { userId: "u3", displayName: "Three", avatar: "T3", votedAt: "2024-01-01T10:00:00Z" },
    { userId: "u4", displayName: "Four", avatar: "F4", votedAt: "2024-01-01T12:00:00Z" }
  ];

  it("shows followed voters newest first and counts the rest", () => {
    const result = getFollowedPollVoters(voters, new Set(["u1", "u2", "u3", "u4"]));
    expect(result.shown.map((voter) => voter.userId)).toEqual(["u4", "u2", "u3"]);
    expect(result.extra).toBe(1);
  });

  it("leaves out voters the viewer does not follow", () => {
    const result = getFollowedPollVoters(voters, new Set(["u1", "u3"]));
    expect(result.shown.map((voter) => voter.userId)).toEqual(["u3", "u1"]);
    expect(result.extra).toBe(0);
  });

  it("handles options without a voter list", () => {
    expect(getFollowedPollVoters(undefined, new Set(["u1"]))).toEqual({ shown: [], extra: 0 });
  });

  it("seeds each option's starting count from its voters", () => {
    expect(getInitialPollVotes({
      options: [
        { id: "a", label: "A", voters: voters.slice(0, 3) },
        { id: "b", label: "B" }
      ]
    })).toEqual([3, 0]);
    expect(getInitialPollVotes(undefined)).toEqual([]);
  });

  it("adds the viewer's vote to seeded counts", () => {
    expect(applyPollVote({ votes: [3, 0], selected: [] }, 1, false, 2).votes).toEqual([3, 1]);
  });
});

describe("weighted poll order", () => {
  const options = ["One", "Two", "Three", "Four"].map((label, index) => ({
    id: `poll-option-${index + 1}`,
    label
  }));

  it("keeps the author's order when every count is equal", () => {
    const labels = getRankedPollOptions(options, []).map((entry) => entry.option.label);
    expect(labels).toEqual(["One", "Two", "Three", "Four"]);
    expect(getRankedPollOptions(options, [1, 1, 1, 1]).map((entry) => entry.option.label)).toEqual(labels);
  });

  it("puts the most votes first and breaks ties by original position", () => {
    const ranked = getRankedPollOptions(options, [1, 3, 0, 3]);
    expect(ranked.map((entry) => entry.option.label)).toEqual(["Two", "Four", "One", "Three"]);
    expect(ranked.map((entry) => entry.originalIndex)).toEqual([1, 3, 0, 2]);
    expect(ranked.map((entry) => entry.votes)).toEqual([3, 3, 1, 0]);
  });

  it("treats missing vote counts as zero", () => {
    expect(getRankedPollOptions(options, []).every((entry) => entry.votes === 0)).toBe(true);
  });
});

describe("poll percentages", () => {
  it("rounds each option's share", () => {
    expect(getPollPercent(1, 3)).toBe(33);
    expect(getPollPercent(2, 3)).toBe(67);
  });

  it("stays at zero without votes", () => {
    expect(getPollPercent(0, 0)).toBe(0);
    expect(getPollPercent(0, 4)).toBe(0);
  });
});
