export type TagSuggestionSource = {
  text?: string;
  tags?: readonly string[];
};

export type TagSuggestion = {
  tag: string;
  /** True when another post with similar words used this tag. */
  fromSimilarPosts: boolean;
};

/** Keeps one accidental very long paste from breaking a tag chip or feed card. */
export const maxPostTagLength = 30;

const popularTags = [
  { tag: "community", keywords: ["community", "communities", "group", "groups", "connection", "connections", "discussion", "discussions", "conversation", "conversations"] },
  { tag: "photography", keywords: ["photo", "photos", "photograph", "photography", "camera", "picture", "pictures", "image", "images", "frame", "frames"] },
  { tag: "makers-lab", keywords: ["make", "makes", "making", "maker", "makers", "project", "projects", "work", "works", "creative", "creativity"] },
  { tag: "art", keywords: ["art", "artistic", "paint", "painting", "draw", "drawing", "illustration", "craft", "crafts"] },
  { tag: "technology", keywords: ["technology", "technologies", "tech", "software", "code", "coding", "tool", "tools"] },
  { tag: "open-source", keywords: ["open", "source", "opensource", "developer", "developers"] },
  { tag: "local-groups", keywords: ["local", "neighborhood", "neighbourhood", "neighbors", "neighbours"] },
] as const;

// A word the composer's keywords match is a stronger topic signal than a
// single word shared with another post, so keyword matches score higher.
const keywordWeight = 3;

// Filler words say nothing about the topic, so they must not make a draft look
// similar to an unrelated post.
const stopWords = new Set([
  "about", "after", "again", "all", "also", "and", "any", "are", "been", "before",
  "being", "both", "but", "can", "could", "did", "does", "doing", "down", "each",
  "every", "for", "from", "get", "got", "had", "has", "have", "her", "here", "him",
  "his", "how", "into", "its", "just", "let", "like", "may", "more", "most", "much",
  "must", "not", "now", "off", "one", "only", "other", "our", "out", "over", "own",
  "post", "posts", "same", "she", "should", "some", "such", "than", "that", "the",
  "their", "them", "then", "there", "these", "they", "this", "those", "through", "too",
  "very", "want", "was", "were", "what", "when", "where", "which", "while", "who",
  "why", "will", "with", "would", "you", "your"
]);

function contentWords(text: string) {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(words.filter((word) => word.length > 2 && !stopWords.has(word)));
}

/** Turns a typed tag into the form posts store, for example "#Local Groups" into "local-groups". */
export function normalizePostTag(tag: string) {
  const cleaned = tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return cleaned.slice(0, maxPostTagLength).replace(/-+$/, "");
}

/** Reads a comma-separated tag field into clean, unique tags. */
export function parsePostTags(value: string): string[] {
  return [...new Set(value.split(",").map(normalizePostTag).filter(Boolean))];
}

/**
 * Suggests tags for a draft post from two signals:
 * words the tag catalogue recognises, and the tags that other people put on
 * posts with similar words.
 */
export function getTagSuggestions(
  text: string,
  limit = 5,
  relatedPosts: readonly TagSuggestionSource[] = []
): TagSuggestion[] {
  const words = contentWords(text);
  if (words.size === 0) {
    return [];
  }

  const scores = new Map<string, number>();
  const keywordOrder = new Map<string, number>();
  const similarTags = new Set<string>();

  popularTags.forEach(({ tag, keywords }, index) => {
    const hits = keywords.reduce((total, keyword) => total + Number(words.has(keyword)), 0);
    if (hits > 0) {
      scores.set(tag, hits * keywordWeight);
      keywordOrder.set(tag, index);
    }
  });

  // Posts count as similar when they share topic words with the draft. Their
  // tags gain one point per shared word, so tags other people used on this
  // kind of content rise to the top even without a keyword match.
  for (const post of relatedPosts) {
    if (!post.tags?.length) {
      continue;
    }

    const postWords = contentWords(post.text ?? "");
    let overlap = 0;
    for (const word of words) {
      if (postWords.has(word)) {
        overlap += 1;
      }
    }

    if (overlap === 0) {
      continue;
    }

    for (const tag of post.tags) {
      const normalized = normalizePostTag(tag);
      if (normalized) {
        scores.set(normalized, (scores.get(normalized) ?? 0) + overlap);
        similarTags.add(normalized);
      }
    }
  }

  return [...scores.entries()]
    .sort(
      ([leftTag, leftScore], [rightTag, rightScore]) =>
        rightScore - leftScore ||
        (keywordOrder.get(leftTag) ?? Number.MAX_SAFE_INTEGER) -
          (keywordOrder.get(rightTag) ?? Number.MAX_SAFE_INTEGER) ||
        leftTag.localeCompare(rightTag)
    )
    .slice(0, limit)
    .map(([tag]) => ({ tag, fromSimilarPosts: similarTags.has(tag) }));
}

/** Tag names only, in the same order as {@link getTagSuggestions}. */
export function getPopularTagSuggestions(
  text: string,
  limit = 5,
  relatedPosts: readonly TagSuggestionSource[] = []
): string[] {
  return getTagSuggestions(text, limit, relatedPosts).map(({ tag }) => tag);
}
