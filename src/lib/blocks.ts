import { normalizeBlockKey } from "./social-rules";

export const BLOCK_STORAGE_KEY = "nativ-demo-blocks";

/** blocker account id -> account ids that account has blocked. */
export type BlockMap = Record<string, string[]>;

const MAX_ID_LENGTH = 120;
const MAX_BLOCKS_PER_ACCOUNT = 500;
const unsafeKeys = new Set(["__proto__", "constructor", "prototype"]);

function isSafeId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_ID_LENGTH &&
    !unsafeKeys.has(value)
  );
}

/**
 * Reads a saved block map and drops malformed entries, so a broken browser
 * store never weakens or breaks blocking.
 */
export function parseBlockMap(raw: string | null): BlockMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: BlockMap = {};
    for (const [blockerId, blockedIds] of Object.entries(parsed)) {
      if (!isSafeId(blockerId) || !Array.isArray(blockedIds)) {
        continue;
      }

      const cleanIds: string[] = [];
      const seen = new Set<string>();
      for (const entry of blockedIds) {
        if (!isSafeId(entry) || entry === blockerId || seen.has(entry)) {
          continue;
        }
        seen.add(entry);
        cleanIds.push(entry);
        if (cleanIds.length >= MAX_BLOCKS_PER_ACCOUNT) {
          break;
        }
      }

      if (cleanIds.length > 0) {
        map[blockerId] = cleanIds;
      }
    }

    return map;
  } catch {
    return {};
  }
}

export function serializeBlockMap(map: BlockMap) {
  return JSON.stringify(map);
}

/** The accounts this person blocked, in the order they were blocked. */
export function getBlockedIdsForUser(
  map: BlockMap,
  userId: string | null | undefined
): string[] {
  if (!userId || !isSafeId(userId)) {
    return [];
  }

  return [...(map[userId] ?? [])];
}

/**
 * Pair keys for every block that involves the viewer, whether the viewer made
 * the block or the other person did. The social rules treat each key as mutual.
 */
export function buildBlockedPairKeys(
  map: BlockMap,
  viewerId: string | null | undefined
): Set<string> {
  const pairs = new Set<string>();
  if (!viewerId || !isSafeId(viewerId)) {
    return pairs;
  }

  for (const [blockerId, blockedIds] of Object.entries(map)) {
    if (!isSafeId(blockerId)) {
      continue;
    }

    if (blockerId === viewerId) {
      for (const blockedId of blockedIds) {
        if (isSafeId(blockedId) && blockedId !== viewerId) {
          pairs.add(normalizeBlockKey(viewerId, blockedId));
        }
      }
      continue;
    }

    if (blockedIds.includes(viewerId)) {
      pairs.add(normalizeBlockKey(viewerId, blockerId));
    }
  }

  return pairs;
}

export function hasBlockedUser(
  map: BlockMap,
  blockerId: string | null | undefined,
  targetId: string | null | undefined
) {
  if (!blockerId || !targetId || blockerId === targetId) {
    return false;
  }

  return getBlockedIdsForUser(map, blockerId).includes(targetId);
}

export function blockUserInMap(
  map: BlockMap,
  blockerId: string,
  targetId: string
): BlockMap {
  if (
    !isSafeId(blockerId) ||
    !isSafeId(targetId) ||
    blockerId === targetId ||
    hasBlockedUser(map, blockerId, targetId)
  ) {
    return map;
  }

  const current = map[blockerId] ?? [];
  if (current.length >= MAX_BLOCKS_PER_ACCOUNT) {
    return map;
  }

  return { ...map, [blockerId]: [...current, targetId] };
}

export function unblockUserInMap(
  map: BlockMap,
  blockerId: string,
  targetId: string
): BlockMap {
  if (!isSafeId(blockerId) || !isSafeId(targetId)) {
    return map;
  }

  const current = map[blockerId];
  if (!current || !current.includes(targetId)) {
    return map;
  }

  const remaining = current.filter((id) => id !== targetId);
  const next = { ...map };
  if (remaining.length > 0) {
    next[blockerId] = remaining;
  } else {
    delete next[blockerId];
  }
  return next;
}

export function readBlockMap(): BlockMap {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    return parseBlockMap(window.localStorage.getItem(BLOCK_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function writeBlockMap(map: BlockMap) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(BLOCK_STORAGE_KEY, serializeBlockMap(map));
  } catch {
    // Keep the in-memory block state when storage is unavailable.
  }
}
