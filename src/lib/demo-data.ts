import type { BadgeSlug } from "@/lib/personalization";
import type { VerificationSealVariant } from "@/components/verified-seal";
import { getProfileBadges } from "./personalization";

type DemoUser = {
  id: string;
  username: string;
  displayName: string;
  verified: boolean;
  verificationType?: VerificationSealVariant;
  bio: string;
  avatar: string;
  createdAt: string;
};

export const demoUsers = [
  {
    id: "user-1",
    username: "calvinm",
    displayName: "Calvin M.",
    verified: true,
    verificationType: "founder",
    bio: "Photographer, maker, and weekend walker.",
    avatar: "CM",
    createdAt: "2024-08-18T00:00:00Z"
  },
  {
    id: "user-2",
    username: "dragonfire",
    displayName: "Dragonfire",
    verified: false,
    bio: "Adventure, photography, and better routines.",
    avatar: "DF",
    createdAt: "2025-01-10T00:00:00Z"
  },
  {
    id: "user-3",
    username: "horizon",
    displayName: "Maya H.",
    verified: true,
    verificationType: "standard",
    bio: "Community first, always.",
    avatar: "MH",
    createdAt: "2023-06-02T00:00:00Z"
  },
  {
    id: "user-4",
    username: "fieldnotes",
    displayName: "Field Notes",
    verified: false,
    bio: "Notes from slow walks, old markets, and the places in between.",
    avatar: "FN",
    createdAt: "2024-11-06T00:00:00Z"
  },
  {
    id: "user-5",
    username: "studionorth",
    displayName: "Studio North",
    verified: true,
    verificationType: "creator",
    bio: "A small studio making useful, beautiful things.",
    avatar: "SN",
    createdAt: "2023-02-21T00:00:00Z"
  },
  {
    id: "user-6",
    username: "horizon-labs",
    displayName: "Horizon Labs",
    verified: false,
    bio: "Open tools for neighborhoods and small groups.",
    avatar: "HL",
    createdAt: "2025-09-14T00:00:00Z"
  }
] satisfies DemoUser[];

export const demoProfileCustomization = {
  theme: "aurora",
  background: "forest",
  nameColor: "nativ"
} as const;

export const demoBadgeAssignments: Record<string, BadgeSlug[]> = {
  "user-1": ["founder", "founding-member", "first-conversation", "community-member", "first-prompt"],
  "user-2": ["first-conversation", "community-member", "first-prompt"],
  "user-3": ["first-post", "first-conversation", "community-member", "first-prompt"],
  "user-4": ["first-post", "first-conversation", "community-member", "community-contributor"],
  "user-5": ["founding-member", "first-post", "community-member", "first-prompt", "prompt-regular"],
  "user-6": ["first-post", "community-member", "one-year-supporting"]
};
export const demoBadgeAsOf = "2026-10-12T00:00:00Z";
export const demoPostCounts: Record<string, number> = {
  "user-1": 18,
  "user-2": 42,
  "user-3": 37,
  "user-4": 9,
  "user-5": 126,
  "user-6": 12
};
/**
 * Seeded follower audiences used only for the Verified Creator eligibility
 * rule. Profile follower counts come from the live follow graph; these values
 * record the large following each green-badged creator qualified with.
 */
export const demoVerifiedCreatorAudiences: Record<string, number> = {
  "user-5": 3421,
  "liker-elena": 2500,
  "liker-paper": 1800
};

export function getDemoPrimaryBadge(userId: string) {
  const user = demoUsers.find((demoUser) => demoUser.id === userId);
  if (!user) {
    return undefined;
  }

  const earnedBadges = getProfileBadges({
    createdAt: user.createdAt,
    postCount: demoPostCounts[userId] ?? 0,
    assignedBadgeSlugs: demoBadgeAssignments[userId],
    now: new Date(demoBadgeAsOf)
  });

  return earnedBadges.find((badge) => badge.slug === "founder") ?? earnedBadges[0];
}

const publicAssetsBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const demoFollowing = new Set(["user-2", "user-3"]);

export const demoBlocks = new Set<string>();

/**
 * A sponsored post is an ad from a brand, not a seeded account: it carries its
 * own brand and product destinations instead of linking to a profile.
 */
export const demoSponsoredPost = {
  id: "post-4",
  authorId: "ad-mosaic",
  visibility: "everyone",
  createdAt: "2024-02-13T14:00:00Z",
  isAd: true,
  text: "Mosaic Studio brings briefs, feedback, and approvals into one calm workspace, so the work keeps moving without another meeting.",
  ad: {
    brandName: "Mosaic",
    brandUrl: `${publicAssetsBasePath}/brand/mosaic/index.html`,
    avatar: "MO",
    productName: "Mosaic Studio",
    productUrl: `${publicAssetsBasePath}/brand/mosaic/index.html#studio`,
    ctaLabel: "Learn more"
  },
  author: {
    displayName: "Mosaic",
    username: "mosaic",
    verified: false,
    avatar: "MO"
  }
} as const;

function demoPollVoter(userId: string, votedAt: string) {
  const user = demoUsers.find((entry) => entry.id === userId);
  if (!user) {
    throw new Error(`Unknown demo poll voter: ${userId}`);
  }

  return {
    userId: user.id,
    displayName: user.displayName,
    avatar: user.avatar,
    votedAt
  };
}

export const demoPosts = [
  {
    id: "post-1",
    authorId: "user-1",
    visibility: "everyone",
    createdAt: "2024-02-10T10:00:00Z",
    isAd: false,
    text: "A better social platform should help people leave feeling better, not more drained.",
    author: demoUsers[0]
  },
  {
    id: "post-2",
    authorId: "user-2",
    visibility: "followers",
    createdAt: "2024-02-11T11:00:00Z",
    isAd: false,
    text: "Morning hike complete. Proof that slower routines can be more energizing than endless feeds.",
    tags: ["wellbeing", "slow-living"],
    author: demoUsers[1]
  },
  {
    id: "post-3",
    authorId: "user-3",
    visibility: "verified-only",
    createdAt: "2024-02-12T09:00:00Z",
    isAd: false,
    communityId: "comm-3",
    text: "Verified communities should help people feel safe, not performative.",
    tags: ["community", "verified"],
    author: demoUsers[2]
  },
  {
    id: "post-poll-1",
    authorId: "user-3",
    visibility: "everyone",
    createdAt: "2024-02-12T12:00:00Z",
    isAd: false,
    text: "What helps you reset after a busy week?",
    tags: ["wellbeing", "community"],
    poll: {
      allowMultiple: true,
      options: [
        {
          id: "poll-option-1",
          label: "A long walk outside",
          voters: [
            demoPollVoter("user-4", "2024-02-12T11:48:00Z"),
            demoPollVoter("user-5", "2024-02-12T11:26:00Z"),
            demoPollVoter("user-3", "2024-02-12T10:52:00Z"),
            demoPollVoter("user-2", "2024-02-12T09:40:00Z")
          ]
        },
        {
          id: "poll-option-2",
          label: "Quiet time alone",
          voters: [
            demoPollVoter("user-2", "2024-02-12T11:10:00Z"),
            demoPollVoter("user-3", "2024-02-12T10:05:00Z")
          ]
        },
        {
          id: "poll-option-3",
          label: "Making something",
          voters: [demoPollVoter("user-5", "2024-02-12T11:35:00Z")]
        },
        {
          id: "poll-option-4",
          label: "Time with friends",
          voters: [demoPollVoter("user-4", "2024-02-12T09:55:00Z")]
        }
      ]
    },
    author: demoUsers[2]
  },
  demoSponsoredPost
] as const;

const seededDiscoveryPosts = [
  {
    id: "discovery-post-1",
    authorId: "user-4",
    visibility: "everyone",
    createdAt: "2026-08-18T13:00:00Z",
    isAd: false,
    text: "A photo walk through the old market district: six frames, one good conversation, and a reminder to look up.",
    tags: ["photography", "community"],
    author: {
      id: "user-4",
      username: "fieldnotes",
      displayName: "Field Notes",
      verified: false,
      avatar: "FN"
    }
  },
  {
    id: "discovery-post-2",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-08-18T11:30:00Z",
    isAd: false,
    text: "What are you making this weekend? Sharing works in progress is more interesting than waiting for perfect results.",
    tags: ["makers-lab", "art", "community"],
    author: {
      id: "user-5",
      username: "studionorth",
      displayName: "Studio North",
      verified: true,
      verificationType: "creator",
      avatar: "SN"
    }
  },
  {
    id: "discovery-post-3",
    authorId: "user-6",
    visibility: "everyone",
    createdAt: "2026-08-18T10:15:00Z",
    isAd: false,
    text: "A tiny open-source tool for neighborhood groups is looking for early testers.",
    tags: ["technology", "open-source", "local-groups"],
    author: {
      id: "user-6",
      username: "horizon-labs",
      displayName: "Horizon Labs",
      verified: false,
      avatar: "HL"
    }
  }
] as const;

export const demoDiscoveryPosts = [
  ...seededDiscoveryPosts,
  {
    id: "repost-discovery-post-1",
    authorId: "user-3",
    visibility: "everyone",
    createdAt: "2026-12-15T09:00:00Z",
    isAd: false,
    text: "Saving this walk for the weekend. The old market district is worth a slow look.",
    repostedBy: {
      id: "user-3",
      displayName: "Maya H.",
      avatar: "MH",
      verified: true,
      verificationType: "standard"
    },
    originalPost: seededDiscoveryPosts[0],
    author: demoUsers[2]
  }
] as const;
