import { normalizePostTag } from "./post-tag-suggestions";

export type SearchablePost = {
  text?: string;
  tags?: readonly string[];
  author?: {
    displayName?: string;
    username?: string;
  };
  repostedBy?: {
    displayName?: string;
  };
  originalPost?: SearchablePost;
};

type SearchTerm = { kind: "tag"; value: string } | { kind: "text"; value: string };

function parseSearchQuery(query: string): SearchTerm[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((term): SearchTerm => {
      if (term.startsWith("#")) {
        const tag = normalizePostTag(term.slice(1));
        if (tag) {
          return { kind: "tag", value: tag };
        }
      }
      return { kind: "text", value: term };
    });
}

function getSearchFields(post: SearchablePost) {
  const tags = new Set<string>();
  const text: string[] = [];

  function visit(current: SearchablePost) {
    if (current.text) {
      text.push(current.text.toLowerCase());
      for (const match of current.text.matchAll(/#([a-z0-9][a-z0-9-]*)/gi)) {
        const tag = normalizePostTag(match[1]);
        if (tag) {
          tags.add(tag);
        }
      }
    }
    for (const rawTag of current.tags ?? []) {
      const tag = normalizePostTag(rawTag);
      if (tag) {
        tags.add(tag);
        text.push(`#${tag}`);
      }
    }
    if (current.author?.displayName) {
      text.push(current.author.displayName.toLowerCase());
    }
    if (current.author?.username) {
      text.push(current.author.username.toLowerCase());
    }
    if (current.repostedBy?.displayName) {
      text.push(current.repostedBy.displayName.toLowerCase());
    }
    if (current.originalPost) {
      visit(current.originalPost);
    }
  }

  visit(post);
  return { tags, text: text.join(" ") };
}

/**
 * Matches posts by words in the post, author, and tags. A query term that
 * starts with # must match a hashtag in the post, its tag list, or a repost's
 * original post.
 */
export function matchesPostSearch(post: SearchablePost, query: string): boolean {
  const terms = parseSearchQuery(query);
  if (!terms.length) {
    return true;
  }

  const fields = getSearchFields(post);
  return terms.every((term) =>
    term.kind === "tag"
      ? fields.tags.has(term.value)
      : fields.text.includes(term.value)
  );
}

export function filterPostsBySearch<T extends SearchablePost>(
  posts: readonly T[],
  query: string
): T[] {
  return posts.filter((post) => matchesPostSearch(post, query));
}
