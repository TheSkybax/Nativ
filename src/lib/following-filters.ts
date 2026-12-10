export const contentFilterOptions = ["text", "photo", "long-form", "poll"] as const;

export type ContentFilter = (typeof contentFilterOptions)[number];
export type ContentFilterSelection = "all" | ContentFilter[];

/**
 * "All content" is a choice of its own. Choosing a type while it is on
 * narrows the feed to that type instead of lighting up every type.
 */
export function toggleContentFilter(
  selection: ContentFilterSelection,
  type: ContentFilter
): ContentFilterSelection {
  if (selection === "all") {
    return [type];
  }

  return selection.includes(type)
    ? selection.filter((current) => current !== type)
    : [...selection, type];
}

/** Type chips stay clear while "All content" is the active choice. */
export function isContentFilterActive(
  selection: ContentFilterSelection,
  type: ContentFilter
): boolean {
  return selection !== "all" && selection.includes(type);
}

/** "All content" matches every post type; a custom selection matches its types. */
export function matchesContentFilter(
  selection: ContentFilterSelection,
  type: ContentFilter
): boolean {
  return selection === "all" || selection.includes(type);
}
