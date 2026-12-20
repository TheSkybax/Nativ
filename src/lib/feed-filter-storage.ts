export const VERIFIED_ONLY_FILTER_STORAGE_KEY = "nativ-demo-verified-only-filter";

export function readVerifiedOnlyFilter(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(VERIFIED_ONLY_FILTER_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeVerifiedOnlyFilter(verifiedOnly: boolean): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      VERIFIED_ONLY_FILTER_STORAGE_KEY,
      verifiedOnly ? "true" : "false"
    );
  } catch {
    // Keep the in-memory choice when storage is unavailable.
  }
}
