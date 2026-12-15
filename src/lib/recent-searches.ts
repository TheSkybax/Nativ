import { normalizePostTag } from "./post-tag-suggestions";

export type RecentSearchEntry = {
  tag: string;
  searchedAt: number;
};

export const COMMUNITY_RECENT_SEARCHES_KEY = "nativ-community-recent-searches";
const maxRecentSearches = 12;

const seededSearches = [
  { tag: "photography", minutesAgo: 4 },
  { tag: "community", minutesAgo: 11 },
  { tag: "wellbeing", minutesAgo: 19 },
  { tag: "open-source", minutesAgo: 32 },
  { tag: "makers-lab", minutesAgo: 47 }
] as const;

export function getSeededCommunitySearches(now = Date.now()): RecentSearchEntry[] {
  return seededSearches.map(({ tag, minutesAgo }) => ({
    tag,
    searchedAt: now - minutesAgo * 60_000
  }));
}

export function parseRecentSearches(raw: string | null): RecentSearchEntry[] {
  if (!raw) {
    return [];
  }

  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) {
      return [];
    }

    const byTag = new Map<string, RecentSearchEntry>();
    for (const item of value) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const tagRaw = "tag" in item && typeof item.tag === "string" ? item.tag : "";
      const searchedAt =
        "searchedAt" in item && typeof item.searchedAt === "number" && Number.isFinite(item.searchedAt)
          ? item.searchedAt
          : null;
      const tag = normalizePostTag(tagRaw);
      if (!tag || searchedAt === null) {
        continue;
      }

      const existing = byTag.get(tag);
      if (!existing || searchedAt > existing.searchedAt) {
        byTag.set(tag, { tag, searchedAt });
      }
    }

    return [...byTag.values()]
      .sort((left, right) => right.searchedAt - left.searchedAt)
      .slice(0, maxRecentSearches);
  } catch {
    return [];
  }
}

export function loadCommunityRecentSearches(
  raw: string | null,
  now = Date.now()
): RecentSearchEntry[] {
  const parsed = parseRecentSearches(raw);
  const seen = new Set(parsed.map((entry) => entry.tag));
  const oldestStored = parsed.length ? parsed[parsed.length - 1].searchedAt : now;
  const fill = getSeededCommunitySearches(now)
    .filter((entry) => !seen.has(entry.tag))
    .map((entry, index) => ({
      tag: entry.tag,
      searchedAt: Math.min(entry.searchedAt, oldestStored - (index + 1) * 60_000)
    }));

  return [...parsed, ...fill]
    .sort((left, right) => right.searchedAt - left.searchedAt)
    .slice(0, maxRecentSearches);
}

export function parseSearchedTags(query: string): string[] {
  const matches = query.toLowerCase().match(/#([a-z0-9][a-z0-9-]*)/g) ?? [];
  return [...new Set(matches.map((match) => normalizePostTag(match.slice(1))).filter(Boolean))];
}

export function recordRecentSearchTags(
  entries: readonly RecentSearchEntry[],
  tags: readonly string[],
  searchedAt = Date.now()
): RecentSearchEntry[] {
  const normalized = [...new Set(tags.map((tag) => normalizePostTag(tag)).filter(Boolean))];
  if (!normalized.length) {
    return [...entries];
  }

  const next = entries.filter((entry) => !normalized.includes(entry.tag));
  return [
    ...normalized.map((tag) => ({ tag, searchedAt })),
    ...next
  ]
    .sort((left, right) => right.searchedAt - left.searchedAt)
    .slice(0, maxRecentSearches);
}

export function getRecentSearchTags(
  entries: readonly RecentSearchEntry[],
  limit = 5
): string[] {
  return [...entries]
    .sort((left, right) => right.searchedAt - left.searchedAt)
    .map((entry) => entry.tag)
    .filter((tag, index, tags) => tags.indexOf(tag) === index)
    .slice(0, limit);
}
