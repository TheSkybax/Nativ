export const AUDIUS_API_BASE = "https://api.audius.co/v1";
export const AUDIUS_CANONICAL_BASE = "https://audius.co";
export const AUDIUS_SEARCH_LIMIT = 100;
/** Keyword search used for the first list shown when no search is typed. */
export const AUDIUS_BROWSE_QUERY = "cc by";

export type AudiusCommercialLicense = "CC BY" | "CC BY-SA" | "CC BY-ND";

/** The only profile music fields saved to browser storage. */
export type ProfileMusicSelection = {
  trackId: string;
  title: string;
  artist: string;
  /** Canonical Audius track page. */
  url: string;
  license: AudiusCommercialLicense;
};

export type ProfileMusicTrack = ProfileMusicSelection & {
  src: string;
  licenseUrl: string;
};

type LicenseDefinition = {
  label: AudiusCommercialLicense;
  url: string;
  /** Raw Audius license strings, including spelling variants in live data. */
  rawNames: readonly string[];
};

// Keep only licenses that allow commercial use. All Rights Reserved,
// NonCommercial, missing, and unknown licenses are dropped.
const COMMERCIAL_LICENSES: readonly LicenseDefinition[] = [
  {
    label: "CC BY",
    url: "https://creativecommons.org/licenses/by/4.0/",
    rawNames: ["Attribution CC BY"]
  },
  {
    label: "CC BY-SA",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
    rawNames: [
      "Attribution-ShareAlike CC BY-SA",
      "Attribution ShareAlike CC BY-SA"
    ]
  },
  {
    label: "CC BY-ND",
    url: "https://creativecommons.org/licenses/by-nd/4.0/",
    rawNames: ["Attribution-NoDerivs CC BY-ND"]
  }
];

function normalizeLicenseName(value: string) {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("en-US");
}

const LICENSE_BY_RAW_NAME = new Map<string, LicenseDefinition>(
  COMMERCIAL_LICENSES.flatMap((definition) =>
    definition.rawNames.map(
      (rawName) => [normalizeLicenseName(rawName), definition] as const
    )
  )
);

const LICENSE_URLS = Object.fromEntries(
  COMMERCIAL_LICENSES.map((definition) => [definition.label, definition.url])
) as Record<AudiusCommercialLicense, string>;

const TRACK_ID_PATTERN = /^[A-Za-z0-9]{1,32}$/;
const SEARCH_SORTS = ["relevant", "recent"] as const;
const SEARCH_CACHE_LIMIT = 20;
const searchCache = new Map<string, readonly ProfileMusicTrack[]>();

function cleanText(value: unknown, maxLength: number) {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 0 && text.length <= maxLength ? text : null;
}

function isCommercialLicense(value: unknown): value is AudiusCommercialLicense {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LICENSE_URLS, value);
}

function canonicalUrlFromPermalink(permalink: unknown) {
  if (
    typeof permalink !== "string" ||
    !permalink.startsWith("/") ||
    permalink.startsWith("//")
  ) {
    return null;
  }

  try {
    const url = new URL(permalink, AUDIUS_CANONICAL_BASE);
    const canonicalUrl = url.toString();
    return url.protocol === "https:" &&
      url.origin === AUDIUS_CANONICAL_BASE &&
      isCanonicalAudiusUrl(canonicalUrl)
      ? canonicalUrl
      : null;
  } catch {
    return null;
  }
}

function isCanonicalAudiusUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith(`${AUDIUS_CANONICAL_BASE}/`)) {
    return false;
  }

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.origin === AUDIUS_CANONICAL_BASE &&
      url.pathname.length > 1 &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function normalizeApiKey(apiKey: string | null | undefined) {
  return typeof apiKey === "string" && apiKey.trim() ? apiKey.trim() : null;
}

/** Reads the optional public API key. Audius allows this key in browser code. */
export function getAudiusApiKey() {
  return normalizeApiKey(process.env.NEXT_PUBLIC_AUDIUS_API_KEY);
}

export function getAudiusLicenseUrl(license: AudiusCommercialLicense) {
  return LICENSE_URLS[license];
}

/** Builds the official Audius stream URL from a saved track ID. */
export function getAudiusStreamUrl(trackId: string, apiKey = getAudiusApiKey()) {
  const normalizedId = trackId.trim();
  if (!TRACK_ID_PATTERN.test(normalizedId)) {
    return "";
  }

  const base = `${AUDIUS_API_BASE}/tracks/${encodeURIComponent(normalizedId)}/stream`;
  const normalizedKey = normalizeApiKey(apiKey);
  return normalizedKey ? `${base}?api_key=${encodeURIComponent(normalizedKey)}` : base;
}

/** Validates and trims a saved music choice to the whitelisted storage fields. */
export function parseProfileMusicSelection(value: unknown): ProfileMusicSelection | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const trackId = typeof record.trackId === "string" ? record.trackId.trim() : "";
  const title = cleanText(record.title, 300);
  const artist = cleanText(record.artist, 200);
  const license = record.license;

  if (
    !TRACK_ID_PATTERN.test(trackId) ||
    !title ||
    !artist ||
    !isCanonicalAudiusUrl(record.url) ||
    !isCommercialLicense(license)
  ) {
    return null;
  }

  return {
    trackId,
    title,
    artist,
    url: record.url,
    license
  };
}

export function toProfileMusicSelection(track: ProfileMusicSelection): ProfileMusicSelection {
  return {
    trackId: track.trackId,
    title: track.title,
    artist: track.artist,
    url: track.url,
    license: track.license
  };
}

/** Adds playback and license link fields that are derived, never stored. */
export function toProfileMusicTrack(
  selection: ProfileMusicSelection | null | undefined
): ProfileMusicTrack | null {
  const parsed = parseProfileMusicSelection(selection);
  if (!parsed) {
    return null;
  }

  return {
    ...parsed,
    src: getAudiusStreamUrl(parsed.trackId),
    licenseUrl: getAudiusLicenseUrl(parsed.license)
  };
}

/** Drops non-streamable, gated, uncredited, and non-commercial Audius tracks. */
export function normalizeAudiusTrack(raw: unknown): ProfileMusicTrack | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  if (record.is_streamable !== true || record.is_stream_gated === true) {
    return null;
  }

  const allowedApiKeys = record.allowed_api_keys;
  if (Array.isArray(allowedApiKeys) && allowedApiKeys.length > 0) {
    return null;
  }

  const rawLicense = typeof record.license === "string" ? record.license : "";
  const license = LICENSE_BY_RAW_NAME.get(normalizeLicenseName(rawLicense));
  if (!license) {
    return null;
  }

  const trackId = typeof record.id === "string" ? record.id.trim() : "";
  if (!TRACK_ID_PATTERN.test(trackId)) {
    return null;
  }

  const title = cleanText(record.title, 300);
  const user =
    record.user && typeof record.user === "object" && !Array.isArray(record.user)
      ? (record.user as Record<string, unknown>)
      : null;
  const artist = cleanText(user?.name, 200) ?? cleanText(user?.handle, 200);
  const url = canonicalUrlFromPermalink(record.permalink);
  if (!title || !artist || !url) {
    return null;
  }

  return {
    trackId,
    title,
    artist,
    url,
    license: license.label,
    src: getAudiusStreamUrl(trackId),
    licenseUrl: license.url
  };
}

function normalizeSearchQuery(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 100);
}

function extractTrackRecords(payload: unknown): unknown[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return [];
  }

  const data = (payload as { data?: unknown }).data;
  return Array.isArray(data) ? data : [];
}

async function fetchAudiusTracks(
  query: string,
  sortMethod: (typeof SEARCH_SORTS)[number],
  apiKey: string | null,
  signal?: AbortSignal
) {
  const url = new URL(`${AUDIUS_API_BASE}/tracks/search`);
  url.searchParams.set("query", query);
  url.searchParams.set("limit", String(AUDIUS_SEARCH_LIMIT));
  url.searchParams.set("sort_method", sortMethod);

  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }

  const response = await fetch(url.toString(), { headers, signal });
  if (!response.ok) {
    throw new Error(`Audius search failed with status ${response.status}.`);
  }

  const payload: unknown = await response.json();
  return extractTrackRecords(payload)
    .map(normalizeAudiusTrack)
    .filter((track): track is ProfileMusicTrack => track !== null);
}

/**
 * Searches the Audius catalog and returns only commercial-safe, streamable
 * tracks. Results are filtered before they enter the small in-memory cache.
 * Read-only endpoints work with browser CORS and do not need a key; an
 * optional public API key raises rate limits.
 */
export async function searchAudiusTracks(
  query: string,
  options: { signal?: AbortSignal; apiKey?: string | null } = {}
): Promise<ProfileMusicTrack[]> {
  const normalizedQuery = normalizeSearchQuery(query);
  if (!normalizedQuery) {
    return [];
  }

  const cacheKey = normalizedQuery.toLocaleLowerCase("en-US");
  const cached = searchCache.get(cacheKey);
  if (cached) {
    // Refresh the entry so the least recently used one is evicted first.
    searchCache.delete(cacheKey);
    searchCache.set(cacheKey, cached);
    return [...cached];
  }

  const apiKey =
    options.apiKey === undefined ? getAudiusApiKey() : normalizeApiKey(options.apiKey);
  const settled = await Promise.allSettled(
    SEARCH_SORTS.map((sortMethod) =>
      fetchAudiusTracks(normalizedQuery, sortMethod, apiKey, options.signal)
    )
  );

  if (options.signal?.aborted) {
    const error = new Error("The Audius request was aborted.");
    error.name = "AbortError";
    throw error;
  }

  const fulfilled = settled.filter(
    (result): result is PromiseFulfilledResult<ProfileMusicTrack[]> => result.status === "fulfilled"
  );
  if (fulfilled.length === 0) {
    const first = settled[0];
    throw first && first.status === "rejected"
      ? first.reason
      : new Error("Audius search failed.");
  }

  const seen = new Set<string>();
  const allowedTracks: ProfileMusicTrack[] = [];
  for (const result of fulfilled) {
    for (const track of result.value) {
      if (!seen.has(track.trackId)) {
        seen.add(track.trackId);
        allowedTracks.push(track);
      }
    }
  }

  // A partial response must not poison the cache: retrying can recover the
  // sort request that failed.
  if (fulfilled.length === settled.length) {
    searchCache.set(cacheKey, allowedTracks);
    if (searchCache.size > SEARCH_CACHE_LIMIT) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey !== undefined) {
        searchCache.delete(oldestKey);
      }
    }
  }

  return [...allowedTracks];
}

export function clearAudiusSearchCache() {
  searchCache.clear();
}
