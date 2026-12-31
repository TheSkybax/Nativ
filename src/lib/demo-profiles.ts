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
  demoUsers
} from "./demo-data";
import { getSeededProfileCustomization } from "./profile-customization-seed";
import {
  extraDiscoveryPosts,
  type ExtraDiscoveryPost
} from "./discovery-seed-posts";
import type { ProfileMusicSelection } from "./profile-music";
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
  /** Uploaded picture stored in this browser. Missing means initials. */
  avatarImage?: string | null;
  createdAt: string;
  joinedLabel: string;
};

export type ProfileBadge = ReturnType<typeof getProfileBadges>[number];

export type ProfileRecord = {
  account: ProfileAccount;
  customization: ProfileCustomization;
  badges: ProfileBadge[];
  visibleBadgeSlugs: BadgeSlug[];
  posts: FeedPost[];
  accountAgeDays: number;
  /** Original-post total used by badge rules. Seeded accounts keep demo history. */
  badgePostCount: number;
};

type ProfileDetails = {
  customization: Partial<ProfileCustomization>;
};

const demoProfileMusic = {
  lofi: {
    trackId: "ng9rl",
    title: "lofi type beat",
    artist: "[bsdu]",
    url: "https://audius.co/bsdu/lofi-type-beat-14815",
    license: "CC BY"
  },
  rain: {
    trackId: "LKKdO",
    title: "leaf beach - rain",
    artist: "Lofi",
    url: "https://audius.co/lofi/leaf-beach-rain-2348",
    license: "CC BY"
  },
  ambient: {
    trackId: "ebloO",
    title: "Mystic Rising (Edan Frei Remix)",
    artist: "Equanimous",
    url: "https://audius.co/Equanimous/mystic-rising-edan-frei-remix-18903",
    license: "CC BY"
  },
  chill: {
    trackId: "emlpr",
    title: "Chill Out (live set)",
    artist: "PARTYPREET",
    url: "https://audius.co/partypreet/chill-out-live-set",
    license: "CC BY"
  },
  lofiNoDerivs: {
    trackId: "mRpav",
    title: "Lo-Fi-1",
    artist: "Audiocydal Music",
    url: "https://audius.co/audiocydal/lo-fi-1",
    license: "CC BY-ND"
  }
} satisfies Record<string, ProfileMusicSelection>;

/**
 * Profile-only fixture data, kept separate from the feed fixtures. Profile
 * post history and connection counts are live: posts come from the fixture
 * posts below and follower and following counts come from the follow graph.
 * Badge rules still use demoPostCounts as their demo activity history.
 */
const profileDetails: Record<string, ProfileDetails> = {
  "user-1": {
    customization: {
      ...getSeededProfileCustomization("user-1"),
      music: demoProfileMusic.lofi
    }
  },
  "user-2": {
    customization: {
      ...getSeededProfileCustomization("user-2"),
      music: demoProfileMusic.rain
    }
  },
  "user-3": {
    customization: {
      ...getSeededProfileCustomization("user-3"),
      music: demoProfileMusic.ambient
    }
  },
  "user-4": {
    customization: {
      ...getSeededProfileCustomization("user-4"),
      music: demoProfileMusic.lofiNoDerivs
    }
  },
  "user-5": {
    customization: {
      ...getSeededProfileCustomization("user-5"),
      music: demoProfileMusic.chill
    }
  },
  "user-6": {
    customization: {
      ...getSeededProfileCustomization("user-6"),
      music: null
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

type ProfilePostFixture =
  | (typeof demoPosts)[number]
  | (typeof demoDiscoveryPosts)[number]
  | ExtraDiscoveryPost;

function toProfilePost(post: ProfilePostFixture): FeedPost {
  const mapped: FeedPost = {
    id: post.id,
    authorId: post.authorId,
    text: post.text ?? "",
    createdAt: post.createdAt,
    visibility: post.visibility,
    communityId: "communityId" in post ? post.communityId : undefined,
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
  return [...demoPosts, ...demoDiscoveryPosts, ...extraDiscoveryPosts]
    .filter(
      (post) =>
        post.authorId === userId &&
        !("isAd" in post && post.isAd) &&
        !("communityId" in post && post.communityId)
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

  const badgePostCount = demoPostCounts[user.id] ?? 0;
  const badges = getProfileBadges({
    createdAt: user.createdAt,
    postCount: badgePostCount,
    assignedBadgeSlugs: demoBadgeAssignments[user.id],
    now: new Date(demoBadgeAsOf)
  });

  return [{
    account: {
      ...user,
      joinedLabel: joinedLabel(user.createdAt)
    },
    customization: buildProfileCustomization({ ...details.customization }),
    badges,
    visibleBadgeSlugs: badges.map((badge) => badge.slug),
    posts: postsFor(user.id),
    accountAgeDays: getAccountAgeDays(user.createdAt, new Date(demoBadgeAsOf)),
    badgePostCount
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
      joinedLabel: joinedLabel(createdAt)
    },
    customization: buildProfileCustomization(),
    badges: [],
    visibleBadgeSlugs: [],
    posts: [],
    accountAgeDays: getAccountAgeDays(createdAt, new Date(demoBadgeAsOf)),
    badgePostCount: 0
  };
}

/**
 * A signed-in account that is not one of the seeded demo people still gets its
 * own profile, with no borrowed history.
 */
export function createDerivedProfile(user: AuthSession): ProfileRecord {
  const createdAt = user.createdAt ?? new Date().toISOString();

  return {
    account: {
      ...user,
      createdAt,
      joinedLabel: "Joined this month"
    },
    customization: buildProfileCustomization(),
    badges: [],
    visibleBadgeSlugs: [],
    posts: [],
    accountAgeDays: getAccountAgeDays(createdAt),
    badgePostCount: 0
  };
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
