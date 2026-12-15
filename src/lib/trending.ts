import { normalizePostTag } from "./post-tag-suggestions";

export type TrendingPost = {
  id: string;
  text?: string;
  tags?: readonly string[];
  isAd?: boolean;
  originalPost?: TrendingPost;
};

export type ExploreTopic = {
  postId: string;
  label: string;
};

const phraseStopWords = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "so", "for", "of", "to",
  "in", "on", "at", "by", "with", "from", "into", "through", "over", "about",
  "after", "before", "between", "under", "up", "down", "out", "off", "this",
  "that", "these", "those", "it", "its", "is", "are", "was", "were", "be",
  "been", "being", "am", "do", "does", "did", "doing", "done", "have", "has",
  "had", "having", "i", "you", "he", "she", "we", "they", "them", "their",
  "our", "your", "his", "her", "my", "me", "us", "who", "what", "when", "where",
  "which", "why", "how", "should", "would", "could", "can", "will", "just",
  "not", "no", "yes", "more", "most", "less", "very", "really", "also", "only",
  "even", "still", "yet", "too", "some", "any", "all", "both", "each", "every",
  "other", "another", "such", "own", "than", "as", "like", "make", "makes",
  "making", "made", "get", "got", "help", "helps", "helping", "feel", "feels",
  "looking", "look", "waiting", "wait", "sharing", "share", "shared", "worth",
  "saving", "save", "complete", "completed", "proof", "reminder", "perfect",
  "interesting", "better", "good", "new", "tiny", "small", "early", "busy"
]);

const questionStarts = new Set([
  "what", "how", "why", "who", "where", "when", "which", "are", "is", "do",
  "does", "did", "can", "could", "should", "would", "will", "have", "has"
]);

function isStopWord(word: string) {
  return phraseStopWords.has(word.toLowerCase());
}

function tagStems(tags: readonly string[] | undefined) {
  return new Set(
    (tags ?? [])
      .flatMap((tag) => normalizePostTag(tag).split("-"))
      .filter((part) => part.length >= 4)
  );
}

function matchesTag(word: string, stems: ReadonlySet<string>) {
  const lower = word.toLowerCase();
  if (lower.length < 4) {
    return false;
  }
  for (const stem of stems) {
    if (stem.startsWith(lower) || lower.startsWith(stem) || stem.startsWith(lower.slice(0, 4))) {
      return true;
    }
  }
  return false;
}

function fallbackTagPhrase(tags: readonly string[] | undefined) {
  const tag = tags?.map((entry) => normalizePostTag(entry)).find(Boolean);
  if (!tag) {
    return null;
  }
  return tag
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function extractKeyPhrase(
  text: string | undefined,
  tags?: readonly string[]
): string | null {
  if (!text?.trim()) {
    return fallbackTagPhrase(tags);
  }

  const stems = tagStems(tags);
  let best: { phrase: string; score: number } | null = null;

  for (const rawClause of text.split(/[.,;:!?\n]+/)) {
    const clause = rawClause.trim();
    const originalWords = clause.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? [];
    const firstWord = originalWords[0];
    if (!firstWord || originalWords.length < 2 || questionStarts.has(firstWord.toLowerCase())) {
      continue;
    }

    const words = [...originalWords];
    while (words.length && isStopWord(words[0])) {
      words.shift();
    }
    while (words.length && isStopWord(words[words.length - 1])) {
      words.pop();
    }
    if (words.length < 2) {
      continue;
    }

    for (let start = 0; start < words.length; start += 1) {
      for (let length = 2; length <= 4 && start + length <= words.length; length += 1) {
        const window = words.slice(start, start + length);
        if (isStopWord(window[0]) || isStopWord(window[window.length - 1])) {
          continue;
        }
        const contentCount = window.filter((word) => !isStopWord(word)).length;
        if (contentCount < 2) {
          continue;
        }

        let score = contentCount * 2;
        if (length === 2) score += 3;
        else if (length === 3) score += 2;
        score -= start * 0.1;
        if (window.some((word) => matchesTag(word, stems))) {
          score += 2;
        }

        const phrase = window.join(" ");
        // Keep the earlier phrase when two candidates tie.
        if (!best || score > best.score) {
          best = { phrase, score };
        }
      }
    }
  }

  if (!best) {
    return fallbackTagPhrase(tags);
  }

  return best.phrase.charAt(0).toUpperCase() + best.phrase.slice(1);
}

export function getExploreTopics(
  posts: readonly TrendingPost[],
  limit = 4
): ExploreTopic[] {
  const topics: ExploreTopic[] = [];
  const seen = new Set<string>();

  for (const post of posts) {
    if (post.isAd) {
      continue;
    }
    const label = extractKeyPhrase(post.text, post.tags);
    if (!label) {
      continue;
    }
    const key = label.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    topics.push({ postId: post.id, label });
    if (topics.length >= limit) {
      break;
    }
  }

  return topics;
}

export function getTrendingTags(
  posts: readonly TrendingPost[],
  limit = 4
): string[] {
  const stats = new Map<string, { weight: number; firstSeen: number }>();
  let order = 0;
  // Only the top few posts drive the sidebar, so loading lower-ranked pages
  // never reshuffles the tags while someone scrolls.
  const rankedPosts = posts.slice(0, 4);

  rankedPosts.forEach((post, index) => {
    if (post.isAd) {
      return;
    }

    const weight = rankedPosts.length - index;
    const seenForPost = new Set<string>();

    function visit(current: TrendingPost) {
      for (const rawTag of current.tags ?? []) {
        const tag = normalizePostTag(rawTag);
        if (!tag || seenForPost.has(tag)) {
          continue;
        }
        seenForPost.add(tag);
        const existing = stats.get(tag);
        order += 1;
        if (existing) {
          existing.weight += weight;
        } else {
          stats.set(tag, { weight, firstSeen: order });
        }
      }
      if (current.originalPost) {
        visit(current.originalPost);
      }
    }

    visit(post);
  });

  return [...stats.entries()]
    .sort(
      ([leftTag, left], [rightTag, right]) =>
        right.weight - left.weight ||
        left.firstSeen - right.firstSeen ||
        leftTag.localeCompare(rightTag)
    )
    .slice(0, limit)
    .map(([tag]) => tag);
}
