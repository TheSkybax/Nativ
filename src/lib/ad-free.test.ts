import { describe, expect, it } from "vitest";
import {
  AD_FREE_CURRENCY,
  AD_FREE_DEMO_NOTE,
  AD_FREE_DISCLOSURE,
  AD_FREE_PERIOD_DAYS,
  AD_FREE_PERIOD_MS,
  AD_FREE_PLAN,
  AD_FREE_PRICE_CENTS,
  AD_FREE_PRICE_LABEL,
  AD_FREE_STORAGE_KEY,
  cancelAdFreeSubscription,
  isAdFreeActive,
  isAdFreeSubscription,
  parseAdFreeSubscriptionMap,
  readAdFreeSubscription,
  readAdFreeSubscriptionMap,
  setAdFreeSponsoredDiscovery,
  shouldShowSponsoredDiscovery,
  startAdFreeSubscription,
  type AdFreeStorage,
  type AdFreeSubscription
} from "./ad-free";

const START = new Date("2026-12-21T12:00:00.000Z");

function createMemoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const storage: AdFreeStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    }
  };
  return { storage, values };
}

function fakeSubscription(overrides: Partial<AdFreeSubscription> = {}): AdFreeSubscription {
  return {
    accountId: "demo-river",
    subscriptionId: "sub_demo_abc123",
    plan: AD_FREE_PLAN,
    priceCents: AD_FREE_PRICE_CENTS,
    currency: AD_FREE_CURRENCY,
    startedAt: START.toISOString(),
    currentPeriodEnd: new Date(START.getTime() + AD_FREE_PERIOD_MS).toISOString(),
    canceledAt: null,
    showSponsoredDiscovery: false,
    ...overrides
  };
}

describe("ad-free weekly plan", () => {
  it("states the 99 cent weekly price and demo checkout boundary", () => {
    expect(AD_FREE_PRICE_LABEL).toBe("$0.99");
    expect(AD_FREE_PRICE_CENTS).toBe(99);
    expect(AD_FREE_CURRENCY).toBe("USD");
    expect(AD_FREE_PERIOD_DAYS).toBe(7);
    expect(AD_FREE_DISCLOSURE).toContain("$0.99 per week");
    expect(AD_FREE_DISCLOSURE).toContain("Sponsored posts in Discovery");
    expect(AD_FREE_DEMO_NOTE).toContain("no card is charged");
    expect(AD_FREE_DEMO_NOTE).toContain("7 days");
    expect(AD_FREE_DEMO_NOTE).toContain("even if you cancel");
  });

  it("validates a weekly subscription record", () => {
    const valid = fakeSubscription();

    expect(isAdFreeSubscription(valid)).toBe(true);
    expect(isAdFreeSubscription(valid, "demo-river")).toBe(true);
    expect(isAdFreeSubscription(valid, "demo-other")).toBe(false);
    expect(isAdFreeSubscription({ ...valid, accountId: " __proto__ " })).toBe(false);
    expect(isAdFreeSubscription({ ...valid, subscriptionId: "" })).toBe(false);
    expect(isAdFreeSubscription({ ...valid, plan: "monthly" })).toBe(false);
    expect(isAdFreeSubscription({ ...valid, priceCents: 100 })).toBe(false);
    expect(isAdFreeSubscription({ ...valid, currency: "EUR" })).toBe(false);
    expect(isAdFreeSubscription({ ...valid, startedAt: "not-a-date" })).toBe(false);
    expect(
      isAdFreeSubscription({
        ...valid,
        currentPeriodEnd: new Date(START.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString()
      })
    ).toBe(false);
    expect(isAdFreeSubscription({ ...valid, canceledAt: "not-a-date" })).toBe(false);
    expect(
      isAdFreeSubscription({
        ...valid,
        canceledAt: new Date(START.getTime() - 1).toISOString()
      })
    ).toBe(false);
    expect(
      isAdFreeSubscription({
        ...valid,
        canceledAt: new Date(START.getTime() + AD_FREE_PERIOD_MS + 1).toISOString()
      })
    ).toBe(false);
    expect(isAdFreeSubscription({ ...valid, showSponsoredDiscovery: "no" })).toBe(false);
    expect(isAdFreeSubscription(null)).toBe(false);
    expect(isAdFreeSubscription([])).toBe(false);
  });

  it("starts a seven-day subscription for 99 cents and saves it per account", () => {
    const { storage } = createMemoryStorage();

    const first = startAdFreeSubscription("demo-river", START, storage);
    expect(first).not.toBeNull();
    expect(first).toMatchObject({
      accountId: "demo-river",
      plan: "weekly",
      priceCents: 99,
      currency: "USD",
      startedAt: START.toISOString(),
      currentPeriodEnd: new Date(START.getTime() + AD_FREE_PERIOD_MS).toISOString(),
      canceledAt: null,
      showSponsoredDiscovery: false
    });
    expect(first?.subscriptionId).toMatch(/^sub_demo_[a-z0-9]+$/);
    expect(readAdFreeSubscription("demo-river", storage)).toEqual(first);
    expect(readAdFreeSubscription("demo-other", storage)).toBeNull();

    const second = startAdFreeSubscription("demo-other", START, storage);
    expect(second).not.toBeNull();
    expect(readAdFreeSubscriptionMap(storage)).toEqual({
      "demo-river": first,
      "demo-other": second
    });
  });

  it("treats an active plan as ad-free only inside its paid week", () => {
    const subscription = fakeSubscription();
    const end = new Date(START.getTime() + AD_FREE_PERIOD_MS);

    expect(isAdFreeActive(subscription, START)).toBe(true);
    expect(isAdFreeActive(subscription, new Date(START.getTime() + 6 * 24 * 60 * 60 * 1000))).toBe(true);
    expect(isAdFreeActive(subscription, end)).toBe(false);
    expect(isAdFreeActive(subscription, new Date(end.getTime() + 1))).toBe(false);
    expect(isAdFreeActive(subscription, new Date(START.getTime() - 1))).toBe(false);
    expect(isAdFreeActive(null, START)).toBe(false);
  });

  it("keeps ad-free on through the paid week after the subscription is canceled", () => {
    const { storage } = createMemoryStorage();
    const subscription = startAdFreeSubscription("demo-river", START, storage);
    expect(subscription).not.toBeNull();

    const cancelTime = new Date(START.getTime() + 60_000);
    const canceled = cancelAdFreeSubscription("demo-river", cancelTime, storage);
    const end = new Date(START.getTime() + AD_FREE_PERIOD_MS);
    expect(canceled?.canceledAt).toBe(cancelTime.toISOString());
    expect(isAdFreeActive(canceled, new Date(START.getTime() + 120_000))).toBe(true);
    expect(
      isAdFreeActive(canceled, new Date(START.getTime() + 6 * 24 * 60 * 60 * 1000))
    ).toBe(true);
    expect(isAdFreeActive(canceled, end)).toBe(false);
    expect(isAdFreeActive(canceled, new Date(end.getTime() + 1))).toBe(false);
    expect(readAdFreeSubscription("demo-river", storage)).toEqual(canceled);
    // A second cancel keeps the first cancellation time.
    expect(
      cancelAdFreeSubscription("demo-river", new Date(START.getTime() + 120_000), storage)
    ).toEqual(canceled);
    expect(cancelAdFreeSubscription("demo-missing", START, storage)).toBeNull();
  });

  it("does not cancel a plan before it starts or after its paid week ends", () => {
    const { storage } = createMemoryStorage();
    const subscription = startAdFreeSubscription("demo-river", START, storage);
    expect(subscription).not.toBeNull();
    const end = new Date(START.getTime() + AD_FREE_PERIOD_MS);

    expect(cancelAdFreeSubscription("demo-river", new Date(START.getTime() - 1), storage)).toBeNull();
    expect(cancelAdFreeSubscription("demo-river", end, storage)).toBeNull();
    expect(cancelAdFreeSubscription("demo-river", new Date(end.getTime() + 1), storage)).toBeNull();
    expect(readAdFreeSubscription("demo-river", storage)).toEqual(subscription);
  });

  it("keeps sponsored Discovery posts hidden for active subscribers until they opt in", () => {
    const { storage } = createMemoryStorage();
    const subscription = startAdFreeSubscription("demo-river", START, storage);
    expect(subscription).not.toBeNull();
    if (!subscription) {
      return;
    }

    expect(shouldShowSponsoredDiscovery(null, START)).toBe(true);
    expect(shouldShowSponsoredDiscovery(subscription, START)).toBe(false);

    const optedIn = setAdFreeSponsoredDiscovery("demo-river", true, storage);
    expect(optedIn?.showSponsoredDiscovery).toBe(true);
    expect(shouldShowSponsoredDiscovery(optedIn, START)).toBe(true);
    expect(readAdFreeSubscription("demo-river", storage)?.showSponsoredDiscovery).toBe(true);

    expect(shouldShowSponsoredDiscovery(optedIn, new Date(START.getTime() + AD_FREE_PERIOD_MS))).toBe(true);
  });

  it("keeps the Discovery sponsored rule while a canceled plan finishes its paid week", () => {
    const { storage } = createMemoryStorage();
    const subscription = startAdFreeSubscription("demo-river", START, storage);
    expect(subscription).not.toBeNull();
    const canceled = cancelAdFreeSubscription(
      "demo-river",
      new Date(START.getTime() + 60_000),
      storage
    );
    const duringWeek = new Date(START.getTime() + 2 * 24 * 60 * 60 * 1000);

    expect(isAdFreeActive(canceled, duringWeek)).toBe(true);
    expect(shouldShowSponsoredDiscovery(canceled, duringWeek)).toBe(false);
    expect(
      shouldShowSponsoredDiscovery(canceled, new Date(START.getTime() + AD_FREE_PERIOD_MS))
    ).toBe(true);
  });

  it("remembers the Discovery opt-in when a lapsed subscriber subscribes again", () => {
    const { storage } = createMemoryStorage();
    const first = startAdFreeSubscription("demo-river", START, storage);
    expect(first).not.toBeNull();
    expect(setAdFreeSponsoredDiscovery("demo-river", true, storage)?.showSponsoredDiscovery).toBe(true);

    const later = new Date(START.getTime() + AD_FREE_PERIOD_MS + 60_000);
    const second = startAdFreeSubscription("demo-river", later, storage);
    expect(second).toMatchObject({
      startedAt: later.toISOString(),
      canceledAt: null,
      showSponsoredDiscovery: true
    });
    expect(second?.subscriptionId).not.toBe(first?.subscriptionId);
  });

  it("rejects malformed stored maps and unsafe account keys", () => {
    const valid = fakeSubscription();
    const map = parseAdFreeSubscriptionMap(
      "{" +
        `"demo-river":${JSON.stringify(valid)},` +
        `"demo-bad":${JSON.stringify({ ...valid, accountId: "demo-bad", priceCents: 5 })},` +
        `"demo-mismatch":${JSON.stringify(valid)},` +
        `"__proto__":${JSON.stringify({ ...valid, accountId: "__proto__" })}` +
        "}"
    );

    expect(map).toEqual({ "demo-river": valid });
    expect(parseAdFreeSubscriptionMap("{oops")).toEqual({});
    expect(parseAdFreeSubscriptionMap("[]")).toEqual({});
    expect(parseAdFreeSubscriptionMap(null)).toEqual({});
    expect(readAdFreeSubscriptionMap(null)).toEqual({});
    expect(readAdFreeSubscription("__proto__", createMemoryStorage().storage)).toBeNull();
  });

  it("returns null when storage is unavailable or cannot save", () => {
    const blocked: AdFreeStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      }
    };

    expect(startAdFreeSubscription("demo-river", START, null)).toBeNull();
    expect(startAdFreeSubscription("demo-river", START, blocked)).toBeNull();
    expect(startAdFreeSubscription(" __proto__ ", START, createMemoryStorage().storage)).toBeNull();
    expect(startAdFreeSubscription("demo-river", new Date("invalid"), createMemoryStorage().storage)).toBeNull();
    expect(cancelAdFreeSubscription("demo-river", START, null)).toBeNull();
    expect(setAdFreeSponsoredDiscovery("demo-river", true, blocked)).toBeNull();
    expect(setAdFreeSponsoredDiscovery("demo-missing", true, createMemoryStorage().storage)).toBeNull();
    expect(AD_FREE_STORAGE_KEY).toBe("nativ-demo-ad-free");
  });
});
