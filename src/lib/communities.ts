export type CommunityCard = {
  id: string;
  slug: string;
  name: string;
  description: string;
  visibility: "public" | "private" | "restricted";
  members: number;
  verifiedOnly: boolean;
  moderatorCount: number;
  tags: string[];
};

export const demoCommunities: CommunityCard[] = [
  {
    id: "comm-1",
    slug: "calm-communities",
    name: "Calm Communities",
    description: "A place for thoughtful, low-pressure conversation and practical routines.",
    visibility: "public",
    members: 2043,
    verifiedOnly: false,
    moderatorCount: 3,
    tags: ["wellbeing", "slow living", "support"]
  },
  {
    id: "comm-2",
    slug: "verified-circle",
    name: "Verified Circle",
    description: "A trusted community where verified participation is encouraged for safety.",
    visibility: "restricted",
    members: 873,
    verifiedOnly: true,
    moderatorCount: 2,
    tags: ["verified", "safe spaces", "trust"]
  },
  {
    id: "comm-3",
    slug: "makers-lab",
    name: "Makers Lab",
    description: "Share practical experiments, thoughtful builds, and creative prototypes.",
    visibility: "public",
    members: 1512,
    verifiedOnly: false,
    moderatorCount: 3,
    tags: ["creativity", "projects", "learning"]
  }
];

/** A leading # is accepted so a displayed tag can be copied into the field. */
export function normalizeCommunitySearchQuery(query: string) {
  return query.trim().replace(/^#+\s*/, "").toLowerCase();
}

/**
 * Search covers the name, the description text, and every tag. Selected tags
 * are combined with the text search, and a community must have all of them.
 */
export function filterCommunitiesBySearch<
  T extends Pick<CommunityCard, "name" | "description" | "tags">
>(communities: readonly T[], query: string, selectedTags: readonly string[] = []): T[] {
  const normalizedQuery = normalizeCommunitySearchQuery(query);
  const normalizedTags = selectedTags
    .map(normalizeCommunitySearchQuery)
    .filter(Boolean);

  if (!normalizedQuery && !normalizedTags.length) {
    return [...communities];
  }

  return communities.filter((community) => {
    const matchesText =
      !normalizedQuery ||
      [community.name, community.description, ...community.tags]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    if (!matchesText) {
      return false;
    }

    const communityTags = new Set(community.tags.map((tag) => tag.trim().toLowerCase()));
    return normalizedTags.every((tag) => communityTags.has(tag));
  });
}

/**
 * Tags are popular when many communities use them, then when those
 * communities reach more people. The result only includes tags that a search
 * can find right now.
 */
export function getPopularCommunityTags(
  communities: ReadonlyArray<Pick<CommunityCard, "members" | "tags">>,
  limit = 6
) {
  const stats = new Map<string, { uses: number; members: number }>();

  for (const community of communities) {
    const seen = new Set<string>();

    for (const rawTag of community.tags) {
      const tag = rawTag.trim().toLowerCase();
      if (!tag || seen.has(tag)) {
        continue;
      }

      seen.add(tag);
      const current = stats.get(tag) ?? { uses: 0, members: 0 };
      stats.set(tag, {
        uses: current.uses + 1,
        members: current.members + community.members
      });
    }
  }

  return [...stats.entries()]
    .sort(
      ([firstTag, first], [secondTag, second]) =>
        second.uses - first.uses ||
        second.members - first.members ||
        firstTag.localeCompare(secondTag)
    )
    .slice(0, Math.max(0, Math.floor(limit)))
    .map(([tag]) => tag);
}

const demoCommunitySlugs = new Set(demoCommunities.map((community) => community.slug));

/**
 * The demo export only prerenders the seeded community slugs. A community
 * created in the browser has no static page, so it opens through the shared
 * client route instead. Both paths render the same community space.
 */
export function getCommunityHref(slug: string) {
  return demoCommunitySlugs.has(slug)
    ? `/communities/${slug}`
    : `/communities/view?slug=${encodeURIComponent(slug)}`;
}

export const demoCommunityPosts = [
  {
    id: "community-post-1",
    authorId: "user-1",
    communityId: "comm-1",
    createdAt: "2026-08-14T09:00:00Z",
    title: "What’s one small routine that made your week calmer?",
    body: "I started leaving my phone in another room during the first hour of the morning and it changed my energy more than I expected.",
    author: "Calvin M."
  },
  {
    id: "community-post-2",
    authorId: "user-2",
    communityId: "comm-2",
    createdAt: "2026-08-15T14:00:00Z",
    title: "How do you know a community feels safe?",
    body: "Trust is built by clear rules, predictable moderation, and user control over visibility.",
    author: "Dragonfire"
  },
  {
    id: "community-post-3",
    authorId: "user-3",
    communityId: "comm-3",
    createdAt: "2026-08-16T08:30:00Z",
    title: "Prototype drop: a calm-note-taking workflow",
    body: "Tiny personal systems are often more useful than huge productivity suites.",
    author: "Maya H."
  }
];
