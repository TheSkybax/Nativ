import { demoUsers } from "./demo-data";

type DiscoverySeedVisibility = "everyone" | "followers" | "verified-only";

export type ExtraDiscoveryPost = {
  id: string;
  authorId: string;
  visibility: DiscoverySeedVisibility;
  createdAt: string;
  isAd: false;
  text: string;
  tags: string[];
  author: (typeof demoUsers)[number];
};

const extraDiscoverySeed = [
  {
    id: "discovery-extra-01",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-12-09T09:20:00Z",
    text: "Weekend repair cafe fixed three lamps and a wobbly chair. Small wins count.",
    tags: ["repair", "community", "makers-lab"],
    likeCount: 2,
    commentCount: 1
  },
  {
    id: "discovery-extra-02",
    authorId: "user-4",
    visibility: "everyone",
    createdAt: "2026-12-08T16:00:00Z",
    text: "A quiet corner of the library has become my favorite place to read on rainy afternoons.",
    tags: ["reading", "wellbeing", "local-groups"],
    likeCount: 3,
    commentCount: 0
  },
  {
    id: "discovery-extra-03",
    authorId: "user-6",
    visibility: "everyone",
    createdAt: "2026-12-07T11:10:00Z",
    text: "Our block planted herbs along the fence. Neighbors now trade recipes and watering shifts.",
    tags: ["gardening", "community", "local-groups"],
    likeCount: 1,
    commentCount: 2
  },
  {
    id: "discovery-extra-04",
    authorId: "user-3",
    visibility: "verified-only",
    createdAt: "2026-12-06T14:30:00Z",
    text: "New verified guide explains how local groups can moderate events fairly.",
    tags: ["community", "verified", "local-groups"],
    likeCount: 2,
    commentCount: 1
  },
  {
    id: "discovery-extra-05",
    authorId: "user-2",
    visibility: "followers",
    createdAt: "2026-12-05T18:45:00Z",
    text: "Three chords on an old guitar made the whole room join in. Music still surprises me.",
    tags: ["music", "community", "art"],
    likeCount: 3,
    commentCount: 0
  },
  {
    id: "discovery-extra-06",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-12-04T08:15:00Z",
    text: "Design note: clear labels help more people join than a clever hidden menu.",
    tags: ["design", "accessibility", "technology"],
    likeCount: 1,
    commentCount: 2
  },
  {
    id: "discovery-extra-07",
    authorId: "user-4",
    visibility: "everyone",
    createdAt: "2026-12-03T07:40:00Z",
    text: "A slow morning with tea and no notifications felt like a full reset.",
    tags: ["wellbeing", "slow-living"],
    likeCount: 2,
    commentCount: 0
  },
  {
    id: "discovery-extra-08",
    authorId: "user-6",
    visibility: "everyone",
    createdAt: "2026-12-02T13:25:00Z",
    text: "Testing a shared tool library for drills, ladders, and sewing machines.",
    tags: ["makers-lab", "local-groups", "community"],
    likeCount: 1,
    commentCount: 1
  },
  {
    id: "discovery-extra-09",
    authorId: "user-3",
    visibility: "everyone",
    createdAt: "2026-12-01T19:05:00Z",
    text: "What made your neighborhood feel welcoming this month? Share one small story.",
    tags: ["local-groups", "community", "storytelling"],
    likeCount: 1,
    commentCount: 1
  },
  {
    id: "discovery-extra-10",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-11-30T12:50:00Z",
    text: "A public bench facing the water is a tiny piece of civic design.",
    tags: ["public-space", "design", "community"],
    likeCount: 2,
    commentCount: 0
  },
  {
    id: "discovery-extra-11",
    authorId: "user-4",
    visibility: "everyone",
    createdAt: "2026-11-29T09:35:00Z",
    text: "My garden notes: water in the morning, mulch well, and leave space for bees.",
    tags: ["gardening", "wellbeing"],
    likeCount: 0,
    commentCount: 2
  },
  {
    id: "discovery-extra-12",
    authorId: "user-6",
    visibility: "everyone",
    createdAt: "2026-11-28T15:20:00Z",
    text: "Open-source maps help volunteers mark wheelchair-friendly routes around town.",
    tags: ["open-source", "accessibility", "technology"],
    likeCount: 1,
    commentCount: 0
  },
  {
    id: "discovery-extra-13",
    authorId: "user-2",
    visibility: "everyone",
    createdAt: "2026-11-27T08:05:00Z",
    text: "A short walk without headphones made the street sound brand new.",
    tags: ["photography", "slow-living", "wellbeing"],
    likeCount: 0,
    commentCount: 1
  },
  {
    id: "discovery-extra-14",
    authorId: "user-4",
    visibility: "everyone",
    createdAt: "2026-11-26T17:45:00Z",
    text: "Learning to sharpen kitchen knives changed how much I enjoy cooking.",
    tags: ["cooking", "learning", "makers-lab"],
    likeCount: 1,
    commentCount: 0
  },
  {
    id: "discovery-extra-15",
    authorId: "user-3",
    visibility: "everyone",
    createdAt: "2026-11-25T10:30:00Z",
    text: "Book swap shelf at the community hall is full again. Take one, leave one.",
    tags: ["reading", "community", "local-groups"],
    likeCount: 0,
    commentCount: 1
  },
  {
    id: "discovery-extra-16",
    authorId: "user-2",
    visibility: "everyone",
    createdAt: "2026-11-24T21:00:00Z",
    text: "Night sky photo attempt from the balcony. City lights won this round.",
    tags: ["photography", "art"],
    likeCount: 1,
    commentCount: 0
  },
  {
    id: "discovery-extra-17",
    authorId: "user-6",
    visibility: "everyone",
    createdAt: "2026-11-23T11:15:00Z",
    text: "Local podcast recorded six neighbors talking about their first jobs.",
    tags: ["storytelling", "local-groups", "music"],
    likeCount: 0,
    commentCount: 0
  },
  {
    id: "discovery-extra-18",
    authorId: "user-3",
    visibility: "everyone",
    createdAt: "2026-11-22T14:10:00Z",
    text: "A simple checklist helped our meetup welcome every new person by name.",
    tags: ["community", "learning"],
    likeCount: 0,
    commentCount: 0
  },
  {
    id: "discovery-extra-19",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-11-21T09:55:00Z",
    text: "Repair notes: label every screw on the table before you take something apart.",
    tags: ["repair", "makers-lab", "learning"],
    likeCount: 1,
    commentCount: 0
  },
  {
    id: "discovery-extra-20",
    authorId: "user-4",
    visibility: "everyone",
    createdAt: "2026-11-20T08:25:00Z",
    text: "Tiny balcony garden update: the mint survived and the basil is thriving.",
    tags: ["gardening", "wellbeing"],
    likeCount: 0,
    commentCount: 0
  },
  {
    id: "discovery-extra-21",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-11-19T13:40:00Z",
    text: "Good alt text describes why a photo matters, not just what is in it.",
    tags: ["accessibility", "photography", "design"],
    likeCount: 0,
    commentCount: 0
  },
  {
    id: "discovery-extra-22",
    authorId: "user-6",
    visibility: "everyone",
    createdAt: "2026-11-18T19:30:00Z",
    text: "Shared a pot of soup with the neighbors after the storm. Everyone brought a bowl.",
    tags: ["community", "cooking", "local-groups"],
    likeCount: 0,
    commentCount: 0
  },
  {
    id: "discovery-extra-23",
    authorId: "user-2",
    visibility: "everyone",
    createdAt: "2026-11-17T10:45:00Z",
    text: "My reading list is finally shorter than my stack of library books.",
    tags: ["reading", "wellbeing"],
    likeCount: 0,
    commentCount: 0
  },
  {
    id: "discovery-extra-24",
    authorId: "user-5",
    visibility: "everyone",
    createdAt: "2026-11-16T16:20:00Z",
    text: "A listeners' guide to three calm albums for focused afternoons.",
    tags: ["music", "wellbeing", "art"],
    likeCount: 0,
    commentCount: 0
  }
] as const;

export type ExtraDiscoverySeed = (typeof extraDiscoverySeed)[number];

const extraDiscoverySeedById = new Map<string, ExtraDiscoverySeed>(
  extraDiscoverySeed.map((seed) => [seed.id, seed])
);

export const extraDiscoveryPosts: ExtraDiscoveryPost[] = extraDiscoverySeed.map(
  ({ likeCount: _likeCount, commentCount: _commentCount, ...seed }) => ({
    ...seed,
    tags: [...seed.tags],
    isAd: false,
    author: demoUsers.find((user) => user.id === seed.authorId) ?? demoUsers[0]
  })
);

const extraDiscoveryPostsById = new Map(
  extraDiscoveryPosts.map((post) => [post.id, post])
);

export function getExtraDiscoverySeed(postId: string) {
  return extraDiscoverySeedById.get(postId);
}

export function getExtraDiscoveryPost(postId: string) {
  return extraDiscoveryPostsById.get(postId);
}
