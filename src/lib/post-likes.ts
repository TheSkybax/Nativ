import { communityPeople, demoPeople, type DemoPerson } from "./demo-people";
import { getExtraDiscoverySeed } from "./discovery-seed-posts";

export type LikeAccount = DemoPerson & {
  likedAt: string;
};

const demoAccounts = demoPeople.filter((person) => person.hasProfile);
const communityAccounts = communityPeople;

/** Only seeded demo posts start with likes. New local posts are unknown here. */
const demoLikeCounts: Record<string, number> = {
  "post-1": 19,
  "post-2": 8,
  "post-3": 14,
  "post-4": 9,
  "discovery-post-1": 12,
  "discovery-post-2": 6,
  "discovery-post-3": 4
};

const demoAccountIds = ["user-2", "user-3", "user-5", "user-4", "user-1", "user-6"];
const demoAccountsById = new Map(demoAccounts.map((account) => [account.userId, account]));

function hashText(text: string) {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function getDemoLikeCount(postId: string): number {
  return demoLikeCounts[postId] ?? getExtraDiscoverySeed(postId)?.likeCount ?? 0;
}

export function getDemoLikersForPost(postId: string): LikeAccount[] {
  const count = getDemoLikeCount(postId);
  if (!count) {
    return [];
  }

  const hash = hashText(postId);
  // Both seeded follows open the list so the founder's hover card leads with
  // accounts they follow. Other demo accounts stay recent for the next rows.
  const followedFirst = hash % 2 === 0 ? ["user-2", "user-3"] : ["user-3", "user-2"];
  const ordered: Omit<LikeAccount, "likedAt">[] = [];

  for (const userId of [...followedFirst, ...demoAccountIds]) {
    const account = demoAccountsById.get(userId);
    if (account && !ordered.some((entry) => entry.userId === account.userId)) {
      ordered.push(account);
    }
  }

  const offset = hash % communityAccounts.length;
  for (let index = 0; index < communityAccounts.length; index += 1) {
    ordered.push(communityAccounts[(offset + index) % communityAccounts.length]);
  }

  const now = Date.now();
  return ordered.slice(0, count).map((account, index) => ({
    ...account,
    likedAt: new Date(now - (index * 43 + 6) * 60_000).toISOString()
  }));
}

export function toggleLiker(
  likers: readonly LikeAccount[],
  liker: LikeAccount
): LikeAccount[] {
  return likers.some((entry) => entry.userId === liker.userId)
    ? likers.filter((entry) => entry.userId !== liker.userId)
    : [liker, ...likers];
}

/** Followed accounts come first, then newest likes. */
export function sortLikersByRelevance(
  likers: readonly LikeAccount[],
  followed: ReadonlySet<string>
) {
  return [...likers].sort((left, right) => {
    const leftFollowed = followed.has(left.userId);
    const rightFollowed = followed.has(right.userId);

    if (leftFollowed !== rightFollowed) {
      return leftFollowed ? -1 : 1;
    }

    return new Date(right.likedAt).getTime() - new Date(left.likedAt).getTime();
  });
}
