/**
 * Builds a shareable link to the post page. The hash points at the card once
 * the page opens.
 */
export function buildPostLink(
  postId: string,
  currentHref: string,
  basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""
): string {
  const url = new URL(currentHref);
  const prefix = basePath.replace(/\/+$/, "");
  url.pathname = `${prefix}/post`;
  url.search = "";
  url.searchParams.set("post", postId);
  url.hash = `post-${postId}`;
  return url.toString();
}

/**
 * Copies text with the async Clipboard API when it is available. Older or
 * non-secure browser contexts get the temporary textarea fallback.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the selection-based copy path.
    }
  }

  if (typeof document === "undefined") {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);
  textarea.select();

  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
