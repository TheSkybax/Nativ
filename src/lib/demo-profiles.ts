import type { FeedPost } from "@/components/feed-post-card";
import type { VerificationSealVariant } from "@/components/verified-seal";
import type { AuthSession } from "./auth-session";
import type { DemoPerson } from "./demo-people";
import {
  demoBadgeAsOf,
  demoBadgeAssignments,
  demoDiscoveryPosts,
  demoPostCounts,
  demoPosts,
  demoProfileCustomization,
  demoUsers
} from "./demo-data";
import {
  buildProfileCustomization,
  getAccountAgeDays,
  getProfileBadges,
  type BadgeSlug,
  type ProfileCustomization
} from "./personalization";

export type ProfileAccount = {
  id: string;
  username: string;
  displayName: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
  bio: string;
  avatar: string;
  createdAt: string;
  joinedLabel: string;
  followers: number;
  verifiedFollowers?: number;
  following: number;
  posts: number;
};

export type ProfileBadge = ReturnType<typeof getProfileBadges>[number];

export type ProfileRecord = {
  account: ProfileAccount;
  customization: ProfileCustomization;
  badges: ProfileBadge[];
  visibleBadgeSlugs: BadgeSlug[];
  posts: FeedPost[];
  accountAgeDays: number;
};

type ProfileDetails = {
  followers: number;
  verifiedFollowers?: number;
  following: number;
  customization: Partial<ProfileCustomization>;
};

/**
 * Profile-only fixture data, kept separate from the feed fixtures. Follower
 * counts and customization are hand-written demo values; post totals come from
 * demoPostCounts so the profile header and badge rules always agree.
 */
const profileDetails: Record<string, ProfileDetails> = {
  "user-1": {
    followers: 12,
    verifiedFollowers: 8,
    following: 73,
    customization: demoProfileCustomization
  },
  "user-2": {
    followers: 248,
    following: 91,
    customization: {
      theme: "sunset",
      background: "sunset",
      nameColor: "gold",
      musicMood: "acoustic"
    }
  },
  "user-3": {
    followers: 1204,
    verifiedFollowers: 415,
    following: 64,
    customization: {
      theme: "forest",
      background: "aurora",
      nameColor: "sage",
      musicMood: "lofi"
    }
  },
  "user-4": {
    followers: 86,
    verifiedFollowers: 0,
    following: 112,
    customization: {
      theme: "forest",
      background: "gradient-green",
      nameColor: "sage",
      musicMood: "acoustic"
    }
  },
  "user-5": {
    followers: 3421,
    verifiedFollowers: 1580,
    following: 48,
    customization: {
      theme: "lilac",
      background: "gradient-blue",
      nameColor: "gold",
      musicMood: "indie"
    }
  },
  "user-6": {
    followers: 214,
    verifiedFollowers: 0,
    following: 33,
    customization: {
      theme: "midnight",
      background: "gradient-purple",
      nameColor: "nativ",
      musicMood: "none"
    }
  }
};

const joinedFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});

function joinedLabel(createdAt: string) {
  return `Joined ${joinedFormatter.format(new Date(createdAt))}`;
}

function toProfilePost(
  post: (typeof demoPosts)[number] | (typeof demoDiscoveryPosts)[number]
): FeedPost {
  const mapped: FeedPost = {
    id: post.id,
    authorId: post.authorId,
    text: post.text ?? "",
    createdAt: post.createdAt,
    visibility: post.visibility,
    isAd: "isAd" in post ? post.isAd : undefined,
    contentType: "poll" in post ? "poll" : "text",
    poll: "poll" in post ? post.poll : undefined,
    tags: "tags" in post ? post.tags : undefined,
    author: post.author
  };

  if ("originalPost" in post) {
    return {
      ...mapped,
      repostedBy: post.repostedBy,
      originalPost: toProfilePost(post.originalPost)
    };
  }

  return mapped;
}

function postsFor(userId: string) {
  return [...demoPosts, ...demoDiscoveryPosts]
    .filter(
      (post) =>
        post.authorId === userId && !("isAd" in post && post.isAd)
    )
    .map(toProfilePost)
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
    );
}

/**
 * The demo profiles a visitor can open from a post, comment or the discovery
 * rail. Each record is everything the profile page needs without knowing the
 * signed-in account.
 */
export const demoProfiles: ProfileRecord[] = demoUsers.flatMap((user) => {
  const details = profileDetails[user.id];

  if (!details) {
    return [];
  }

  const postCount = demoPostCounts[user.id] ?? 0;
  const badges = getProfileBadges({
    createdAt: user.createdAt,
    postCount,
    assignedBadgeSlugs: demoBadgeAssignments[user.id],
    now: new Date(demoBadgeAsOf)
  });

  return [{
    account: {
      ...user,
      joinedLabel: joinedLabel(user.createdAt),
      followers: details.followers,
      verifiedFollowers: details.verifiedFollowers,
      following: details.following,
      posts: postCount
    },
    customization: buildProfileCustomization({ ...details.customization }),
    badges,
    visibleBadgeSlugs: badges.map((badge) => badge.slug),
    posts: postsFor(user.id),
    accountAgeDays: getAccountAgeDays(user.createdAt, new Date(demoBadgeAsOf))
  }];
});

/**
 * Community names have no post history fixtures, but they still get a simple
 * profile page so any link carrying their name has a destination.
 */
export function createKnownPersonProfile(person: DemoPerson): ProfileRecord {
  const createdAt = "2025-02-12T00:00:00.000Z";

  return {
    account: {
      id: person.userId,
      username: person.username,
      displayName: person.displayName,
      verified: Boolean(person.verified),
      verificationType: person.verified ? person.verificationType : undefined,
      bio: "Nativ community member.",
      avatar: person.avatar,
      createdAt,
      joinedLabel: joinedLabel(createdAt),
      followers: person.followers ?? 0,
      verifiedFollowers: 0,
      following: 0,
      posts: 0
    },
    customization: buildProfileCustomization({ musicMood: "none" }),
    badges: [],
    visibleBadgeSlugs: [],
    posts: [],
    accountAgeDays: getAccountAgeDays(createdAt, new Date(demoBadgeAsOf))
  };
}

/**
 * A signed-in account that is not one of the seeded demo people still gets its
 * own profile, with no borrowed history.
 */
export function createDerivedProfile(user: AuthSession): ProfileRecord {
  return {
    account: {
      ...user,
      createdAt: new Date().toISOString(),
      joinedLabel: "Joined this month",
      followers: 0,
      verifiedFollowers: 0,
      following: 0,
      posts: 0
    },
    customization: buildProfileCustomization({ musicMood: "none" }),
    badges: [],
    visibleBadgeSlugs: [],
    posts: [],
    accountAgeDays: 0
  };
}

/**
 * The following total saved on a seeded profile. Accounts without a seeded
 * profile (new email-only members) start at zero.
 */
export function getSeededFollowingTotal(userId: string | null | undefined) {
  if (!userId) {
    return 0;
  }

  return demoProfiles.find((profile) => profile.account.id === userId)?.account.following ?? 0;
}

/**
 * Resolve a `?user=` deep link by profile id first and username second, so a
 * link can be either `/profile?user=user-4` or `/profile?user=fieldnotes`.
 */
export function resolveProfileQuery(
  profiles: readonly ProfileRecord[],
  query: string | null | undefined
) {
  const needle = query?.trim().toLowerCase();

  if (!needle) {
    return undefined;
  }

  return (
    profiles.find((profile) => profile.account.id.toLowerCase() === needle) ??
    profiles.find((profile) => profile.account.username.toLowerCase() === needle)
  );
}
