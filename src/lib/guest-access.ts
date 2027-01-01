/**
 * A first-time visitor lands on the sign-up page. Choosing "Look Around First"
 * gives this browser a guest pass so the visitor can browse Nativ before
 * signing up. The pass clears when someone signs in or out.
 */
export const GUEST_PASS_STORAGE_KEY = "nativ-guest-pass";

export type GuestPassStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Keeps the pass working within the tab when the browser blocks storage.
let memoryPass = false;

function getBrowserStorage(): GuestPassStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function hasGuestPass(
  storage: GuestPassStorage | null = getBrowserStorage()
) {
  if (memoryPass) {
    return true;
  }
  if (!storage) {
    return false;
  }

  try {
    return storage.getItem(GUEST_PASS_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function grantGuestPass(
  storage: GuestPassStorage | null = getBrowserStorage()
) {
  memoryPass = true;
  if (!storage) {
    return;
  }

  try {
    storage.setItem(GUEST_PASS_STORAGE_KEY, "1");
  } catch {
    // The in-memory pass still lets this tab look around.
  }
}

export function clearGuestPass(
  storage: GuestPassStorage | null = getBrowserStorage()
) {
  memoryPass = false;
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(GUEST_PASS_STORAGE_KEY);
  } catch {
    // Nothing else needs to happen if the pass cannot be removed.
  }
}
