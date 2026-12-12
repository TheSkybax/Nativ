import type { CommunityCard } from "./communities";

export const communityNameMinLength = 3;
export const communityNameMaxLength = 40;
export const communityDescriptionMinLength = 12;
export const communityDescriptionMaxLength = 240;
export const communityTagMaxLength = 24;
export const maxCommunityTags = 6;

export type CommunityDraft = {
  name: string;
  description: string;
  tags: readonly string[];
};

export type CommunityDraftErrors = {
  name?: string;
  description?: string;
  tags?: string;
};

export type SimilarCommunityMatch = {
  community: CommunityCard;
  reasons: string[];
  score: number;
};

// These words describe the container, not the topic, so two communities that
// share only "club" or "hub" are not really alike.
const genericCommunityWords = new Set([
  "a",
  "an",
  "and",
  "the",
  "of",
  "for",
  "to",
  "in",
  "on",
  "at",
  "by",
  "with",
  "from",
  "community",
  "communities",
  "club",
  "clubs",
  "group",
  "groups",
  "space",
  "spaces",
  "hub",
  "hubs",
  "circle",
  "circles",
  "society",
  "collective",
  "team",
  "teams",
  "room",
  "rooms",
  "lounge",
  "corner",
  "center",
  "centre",
  "guild",
  "network",
  "zone",
  "world",
  "place",
  "people",
  "local",
  "new"
]);

/** Case, spacing, punctuation and accents do not make a name different. */
export function normalizeCommunityName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function slugifyCommunityName(value: string) {
  const slug = normalizeCommunityName(value)
    .replace(/\s+/g, "-")
    .slice(0, 48)
    .replace(/-+$/g, "");

  return slug || "community";
}

export function createUniqueCommunitySlug(
  name: string,
  communities: readonly Pick<CommunityCard, "slug">[]
) {
  const base = slugifyCommunityName(name);
  if (!communities.some((community) => community.slug === base)) {
    return base;
  }

  let suffix = 2;
  while (communities.some((community) => community.slug === `${base.slice(0, 44)}-${suffix}`)) {
    suffix += 1;
  }

  return `${base.slice(0, 44)}-${suffix}`;
}

export function findExactCommunityMatch(
  name: string,
  communities: readonly CommunityCard[]
) {
  const normalizedName = normalizeCommunityName(name);
  if (!normalizedName) {
    return null;
  }

  const slug = slugifyCommunityName(name);
  return (
    communities.find(
      (community) =>
        community.slug === slug || normalizeCommunityName(community.name) === normalizedName
    ) ?? null
  );
}

function stemCommunityKeyword(token: string) {
  if (token.length > 3 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }

  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }

  return token;
}

function extractCommunityKeywords(values: readonly string[]) {
  const keywords = new Map<string, string>();

  for (const value of values) {
    for (const token of normalizeCommunityName(value).split(" ")) {
      if (token.length < 2 || genericCommunityWords.has(token)) {
        continue;
      }

      const stem = stemCommunityKeyword(token);
      if (!keywords.has(stem)) {
        keywords.set(stem, token);
      }
    }
  }

  return keywords;
}

function levenshteinDistance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let row = 1; row <= a.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= b.length; column += 1) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1)
      );
    }
    previous = current;
  }

  return previous[b.length];
}

function isCloseCommunityName(first: string, second: string) {
  if (!first || !second) {
    return false;
  }

  if (first === second) {
    return true;
  }

  // "Makers" and "Makers Lab" are the same idea with one word missing.
  if (
    Math.min(first.length, second.length) >= 4 &&
    (first.includes(second) || second.includes(first))
  ) {
    return true;
  }

  const longest = Math.max(first.length, second.length);
  if (Math.abs(first.length - second.length) > 2) {
    return false;
  }

  const distance = levenshteinDistance(first, second);
  return distance <= 2 && distance / longest <= 0.24;
}

function quoteKeywords(keywords: string[]) {
  return keywords.map((keyword) => `“${keyword}”`).join(", ");
}

/**
 * Returns every community a new draft looks like. Exact duplicates are not
 * similarities: the create flow sends those to the existing community.
 */
export function findSimilarCommunities(
  draft: Pick<CommunityDraft, "name" | "tags">,
  communities: readonly CommunityCard[]
): SimilarCommunityMatch[] {
  const normalizedName = normalizeCommunityName(draft.name);
  if (!normalizedName) {
    return [];
  }

  const draftKeywords = extractCommunityKeywords([draft.name, ...draft.tags]);
  const draftSlug = slugifyCommunityName(draft.name);

  return communities
    .flatMap((community) => {
      if (
        community.slug === draftSlug ||
        normalizeCommunityName(community.name) === normalizedName
      ) {
        return [];
      }

      const reasons: string[] = [];
      let score = 0;

      if (isCloseCommunityName(normalizedName, normalizeCommunityName(community.name))) {
        reasons.push(`The name is very close to “${community.name}”.`);
        score += 4;
      }

      const communityKeywords = extractCommunityKeywords([community.name, ...community.tags]);
      const sharedKeywords = [...communityKeywords]
        .filter(([stem]) => draftKeywords.has(stem))
        .map(([, label]) => label);

      if (sharedKeywords.length) {
        reasons.push(`Both spaces use the keywords ${quoteKeywords(sharedKeywords.slice(0, 3))}.`);
        score += sharedKeywords.length * 2;
      }

      return reasons.length ? [{ community, reasons, score }] : [];
    })
    .sort(
      (first, second) =>
        second.score - first.score || first.community.name.localeCompare(second.community.name)
    );
}

export function parseCommunityTags(value: string) {
  const tags: string[] = [];
  const seen = new Set<string>();

  for (const part of value.split(",")) {
    const tag = part
      .trim()
      .replace(/^#+/, "")
      .replace(/\s+/g, " ")
      .toLowerCase()
      .slice(0, communityTagMaxLength)
      .trim();

    if (!tag || seen.has(tag)) {
      continue;
    }

    seen.add(tag);
    tags.push(tag);

    if (tags.length >= maxCommunityTags) {
      break;
    }
  }

  return tags;
}

export function validateCommunityDraft(draft: CommunityDraft): CommunityDraftErrors {
  const errors: CommunityDraftErrors = {};
  const name = draft.name.trim();
  const description = draft.description.trim();

  if (!name) {
    errors.name = "Enter a name for your community.";
  } else if (name.length < communityNameMinLength) {
    errors.name = `Use at least ${communityNameMinLength} characters for the name.`;
  } else if (name.length > communityNameMaxLength) {
    errors.name = `Keep the name under ${communityNameMaxLength} characters.`;
  } else if (!/[a-z0-9]/i.test(name)) {
    errors.name = "Use at least one letter or number in the name.";
  }

  if (!description) {
    errors.description = "Add a short description so people know what the space is for.";
  } else if (description.length < communityDescriptionMinLength) {
    errors.description = `Write at least ${communityDescriptionMinLength} characters.`;
  } else if (description.length > communityDescriptionMaxLength) {
    errors.description = `Keep the description under ${communityDescriptionMaxLength} characters.`;
  }

  if (draft.tags.length > maxCommunityTags) {
    errors.tags = `Use no more than ${maxCommunityTags} topics.`;
  }

  return errors;
}
