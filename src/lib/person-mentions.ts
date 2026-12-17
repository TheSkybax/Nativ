export type PersonMentionPerson = {
  userId: string;
  displayName: string;
  username?: string;
};

export type PersonMentionPart =
  | { type: "text"; text: string }
  | { type: "person"; text: string; userId: string };

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Splits free text so every known full display name or @username becomes a
 * person link. Unknown handles stay as plain text. Names are matched longest
 * first, so "Maya H." wins over any shorter overlapping name.
 */
export function splitPersonMentions(
  text: string,
  people: readonly PersonMentionPerson[]
): PersonMentionPart[] {
  if (!text) {
    return [];
  }

  const byHandle = new Map<string, string>();
  const byName = new Map<string, string>();

  for (const person of people) {
    const handle = person.username?.trim().toLowerCase();
    if (handle && !byHandle.has(handle)) {
      byHandle.set(handle, person.userId);
    }

    const name = person.displayName.trim().toLowerCase();
    if (name && !byName.has(name)) {
      byName.set(name, person.userId);
    }
  }

  const names = [...byName.keys()]
    .sort((first, second) => second.length - first.length)
    .map(escapeRegExp);
  const pattern = new RegExp(
    `(?<![A-Za-z0-9_])(@[A-Za-z0-9_]+${names.length ? `|${names.join("|")}` : ""})(?![A-Za-z0-9_])`,
    "gi"
  );
  const parts: PersonMentionPart[] = [];
  let cursor = 0;

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    const token = match[0];
    const userId = token.startsWith("@")
      ? byHandle.get(token.slice(1).toLowerCase())
      : byName.get(token.toLowerCase());

    if (!userId) {
      continue;
    }

    if (index > cursor) {
      parts.push({ type: "text", text: text.slice(cursor, index) });
    }
    parts.push({ type: "person", text: token, userId });
    cursor = index + token.length;
  }

  if (cursor < text.length) {
    parts.push({ type: "text", text: text.slice(cursor) });
  }

  return parts;
}
