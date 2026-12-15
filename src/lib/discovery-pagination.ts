import {
  buildDiscoveryFeed,
  type DiscoveryOptions,
  type DiscoveryPost,
  type DiscoveryViewer,
  type RankedDiscoveryPost
} from "./discovery-rules";

export const DISCOVERY_PAGE_SIZE = 5;

export type DiscoveryPageOptions = Omit<DiscoveryOptions, "limit"> & {
  pageSize?: number;
};

export type DiscoveryPage = {
  posts: RankedDiscoveryPost[];
  nextCursor: string | null;
};

function normalizePageSize(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value) || value < 1) {
    return DISCOVERY_PAGE_SIZE;
  }
  return Math.min(20, Math.trunc(value));
}

function parsePageNumber(page: string | null | undefined) {
  if (!page || !/^\d+$/.test(page)) {
    return 1;
  }
  const parsed = Number.parseInt(page, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getFullRanking(
  posts: ReadonlyArray<DiscoveryPost>,
  viewer: DiscoveryViewer,
  options: DiscoveryPageOptions
) {
  return buildDiscoveryFeed(posts, viewer, {
    ...options,
    limit: Number.MAX_SAFE_INTEGER
  });
}

export function getDiscoveryPageCount(
  posts: ReadonlyArray<DiscoveryPost>,
  viewer: DiscoveryViewer,
  options: DiscoveryPageOptions = {}
) {
  const pageSize = normalizePageSize(options.pageSize);
  const ranked = getFullRanking(posts, viewer, options);
  return Math.max(1, Math.ceil(ranked.length / pageSize));
}

export function getDiscoveryPage(
  posts: ReadonlyArray<DiscoveryPost>,
  viewer: DiscoveryViewer,
  options: DiscoveryPageOptions = {},
  page = "1"
): DiscoveryPage {
  const pageSize = normalizePageSize(options.pageSize);
  const pageNumber = parsePageNumber(page);
  const ranked = getFullRanking(posts, viewer, options);
  const start = (pageNumber - 1) * pageSize;
  const pagePosts = start < ranked.length ? ranked.slice(start, start + pageSize) : [];
  const nextOffset = start + pagePosts.length;
  const nextCursor = nextOffset < ranked.length ? String(pageNumber + 1) : null;

  return { posts: pagePosts, nextCursor };
}

export function mergeDiscoveryPosts<T extends { id: string }>(
  current: readonly T[],
  incoming: readonly T[]
): T[] {
  const seen = new Set(current.map((post) => post.id));
  const fresh = incoming.filter((post) => {
    if (seen.has(post.id)) {
      return false;
    }
    seen.add(post.id);
    return true;
  });
  return fresh.length ? [...current, ...fresh] : current as T[];
}
