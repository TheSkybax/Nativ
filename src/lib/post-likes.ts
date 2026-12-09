import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoUsers } from "./demo-data";

export type LikeAccount = {
  userId: string;
  displayName: string;
  username: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
  /** True only when this account has a profile page to open. */
  hasProfile?: boolean;
  likedAt: string;
};

const demoAccounts = demoUsers.map((user): Omit<LikeAccount, "likedAt"> => ({
  userId: user.id,
  displayName: user.displayName,
  username: user.username,
  avatar: user.avatar,
  verified: user.verified,
  verificationType: "verificationType" in user ? user.verificationType : undefined,
  hasProfile: true
}));

const communityAccounts: Omit<LikeAccount, "likedAt">[] = [
  { userId: "liker-maya", displayName: "Maya Chen", username: "mayachen", avatar: "MC" },
  { userId: "liker-theo", displayName: "Theo Grant", username: "theogrant", avatar: "TG" },
  { userId: "liker-priya", displayName: "Priya Shah", username: "priyashah", avatar: "PS" },
  { userId: "liker-luca", displayName: "Luca Romano", username: "lucaromano", avatar: "LR" },
  { userId: "liker-noor", displayName: "Noor Haddad", username: "noorhaddad", avatar: "NH" },
  { userId: "liker-elena", displayName: "Elena Vidal", username: "elenavidal", avatar: "EV", verified: true, verificationType: "creator" },
  { userId: "liker-marcus", displayName: "Marcus Reed", username: "marcusreed", avatar: "MR" },
  { userId: "liker-sana", displayName: "Sana Iqbal", username: "sanaiqbal", avatar: "SI" },
  { userId: "liker-ben", displayName: "Ben Okafor", username: "benokafor", avatar: "BO" },
  { userId: "liker-iris", displayName: "Iris Walker", username: "iriswalker", avatar: "IW" },
  { userId: "liker-dani", displayName: "Dani Kim", username: "danikim", avatar: "DK", verified: true, verificationType: "standard" },
  { userId: "liker-omar", displayName: "Omar Farouk", username: "omarfarouk", avatar: "OF" },
  { userId: "liker-grace", displayName: "Grace Liu", username: "graceliu", avatar: "GL" },
  { userId: "liker-felix", displayName: "Felix Bauer", username: "felixbauer", avatar: "FB" },
  { userId: "liker-aria", displayName: "Aria Novak", username: "arianovak", avatar: "AN" },
  { userId: "liker-sam", displayName: "Sam Patel", username: "sampatel", avatar: "SP" },
  { userId: "liker-hana", displayName: "Hana Sato", username: "hanasato", avatar: "HS" },
  { userId: "liker-leo", displayName: "Leo Martins", username: "leomartins", avatar: "LM" },
  { userId: "liker-paper", displayName: "Paper Trail", username: "papertrail", avatar: "PT", verified: true, verificationType: "creator" },
  { userId: "liker-rumi", displayName: "Rumi Ali", username: "rumiali", avatar: "RA" }
];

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

export function getDemoLikersForPost(postId: string): LikeAccount[] {
  const count = demoLikeCounts[postId];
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

/**
 * Link to an account only when it has a profile. The viewer always has a
 * profile, including an email-only account that gets a derived one.
 */
export function getLikerProfileHref(liker: LikeAccount, viewerId: string | null) {
  if (!liker.hasProfile && liker.userId !== viewerId) {
    return null;
  }

  return `/profile?user=${encodeURIComponent(liker.userId)}`;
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
