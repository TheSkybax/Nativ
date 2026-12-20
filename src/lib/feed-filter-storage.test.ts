import { afterEach, describe, expect, it, vi } from "vitest";
import {
  VERIFIED_ONLY_FILTER_STORAGE_KEY,
  readVerifiedOnlyFilter,
  writeVerifiedOnlyFilter
} from "./feed-filter-storage";

function stubBrowserStorage(failWrites = false) {
  const values = new Map<string, string>();
  const localStorage = {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (failWrites) {
        throw new Error("Storage is full.");
      }
      values.set(key, value);
    }
  };
  vi.stubGlobal("window", { localStorage });
  return { localStorage, values };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("verified-only feed filter preference", () => {
  it("defaults off when there is no saved choice", () => {
    stubBrowserStorage();

    expect(readVerifiedOnlyFilter()).toBe(false);
  });

  it("remembers both an enabled and a disabled choice", () => {
    const { localStorage } = stubBrowserStorage();

    writeVerifiedOnlyFilter(true);
    expect(readVerifiedOnlyFilter()).toBe(true);
    expect(localStorage.getItem(VERIFIED_ONLY_FILTER_STORAGE_KEY)).toBe("true");

    writeVerifiedOnlyFilter(false);
    expect(readVerifiedOnlyFilter()).toBe(false);
    expect(localStorage.getItem(VERIFIED_ONLY_FILTER_STORAGE_KEY)).toBe("false");
  });

  it("ignores unexpected stored values", () => {
    const { localStorage } = stubBrowserStorage();
    localStorage.setItem(VERIFIED_ONLY_FILTER_STORAGE_KEY, "yes");

    expect(readVerifiedOnlyFilter()).toBe(false);
  });

  it("stays off without a browser window", () => {
    vi.stubGlobal("window", undefined);

    expect(readVerifiedOnlyFilter()).toBe(false);
  });

  it("falls back to off when storage cannot be read", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem() {
          throw new Error("Blocked.");
        }
      }
    });

    expect(readVerifiedOnlyFilter()).toBe(false);
  });

  it("does not throw when storage cannot be written", () => {
    stubBrowserStorage(true);

    expect(() => writeVerifiedOnlyFilter(true)).not.toThrow();
    expect(readVerifiedOnlyFilter()).toBe(false);
  });
});
