export const AD_FREE_STORAGE_KEY = "nativ-demo-ad-free";
export const AD_FREE_PLAN = "weekly" as const;
export const AD_FREE_PRICE_CENTS = 99;
export const AD_FREE_CURRENCY = "USD";
export const AD_FREE_PERIOD_DAYS = 7;
export const AD_FREE_PERIOD_MS = AD_FREE_PERIOD_DAYS * 24 * 60 * 60 * 1000;
export const AD_FREE_PRICE_LABEL = "$0.99";
export const AD_FREE_DISCLOSURE =
  "Pay $0.99 per week to browse Nativ without banner or sidebar ads. Sponsored posts in Discovery are hidden unless you opt in to see them.";
export const AD_FREE_DEMO_NOTE =
  "Demo payment: no card is charged. Your ad-free plan lasts 7 days in this browser, even if you cancel.";

export type AdFreeSubscription = {
  accountId: string;
  subscriptionId: string;
  plan: typeof AD_FREE_PLAN;
  priceCents: typeof AD_FREE_PRICE_CENTS;
  currency: typeof AD_FREE_CURRENCY;
  startedAt: string;
  currentPeriodEnd: string;
  canceledAt: string | null;
  showSponsoredDiscovery: boolean;
};

export type AdFreeSubscriptionMap = Record<string, AdFreeSubscription>;

export type AdFreeStorage = Pick<Storage, "getItem" | "setItem">;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSafeAccountId(accountId: string) {
  return (
    Boolean(accountId) &&
    accountId === accountId.trim() &&
    accountId !== "__proto__" &&
    accountId !== "constructor" &&
    accountId !== "prototype"
  );
}

function parseDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function getBrowserStorage(): AdFreeStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function createSubscriptionId() {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") {
    return null;
  }

  try {
    const values = new Uint8Array(12);
    cryptoApi.getRandomValues(values);
    return `sub_demo_${Array.from(values, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return null;
  }
}

export function isAdFreeSubscription(
  value: unknown,
  expectedAccountId?: string
): value is AdFreeSubscription {
  if (!isPlainObject(value)) {
    return false;
  }

  if (
    typeof value.accountId !== "string" ||
    !isSafeAccountId(value.accountId) ||
    (expectedAccountId !== undefined && value.accountId !== expectedAccountId)
  ) {
    return false;
  }

  if (
    typeof value.subscriptionId !== "string" ||
    !/^sub_demo_[a-z0-9]+$/.test(value.subscriptionId)
  ) {
    return false;
  }

  if (
    value.plan !== AD_FREE_PLAN ||
    value.priceCents !== AD_FREE_PRICE_CENTS ||
    value.currency !== AD_FREE_CURRENCY
  ) {
    return false;
  }

  const startedAt = parseDate(value.startedAt);
  const currentPeriodEnd = parseDate(value.currentPeriodEnd);
  if (
    startedAt === null ||
    currentPeriodEnd === null ||
    currentPeriodEnd - startedAt !== AD_FREE_PERIOD_MS
  ) {
    return false;
  }

  if (value.canceledAt !== null) {
    const canceledAt = parseDate(value.canceledAt);
    if (canceledAt === null || canceledAt < startedAt || canceledAt > currentPeriodEnd) {
      return false;
    }
  }

  return typeof value.showSponsoredDiscovery === "boolean";
}

export function parseAdFreeSubscriptionMap(raw: string | null): AdFreeSubscriptionMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return {};
    }

    const map: AdFreeSubscriptionMap = {};
    for (const [accountId, value] of Object.entries(parsed)) {
      if (isSafeAccountId(accountId) && isAdFreeSubscription(value, accountId)) {
        map[accountId] = value;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function readAdFreeSubscriptionMap(
  storage: AdFreeStorage | null = getBrowserStorage()
): AdFreeSubscriptionMap {
  if (!storage) {
    return {};
  }

  try {
    return parseAdFreeSubscriptionMap(storage.getItem(AD_FREE_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function readAdFreeSubscription(
  accountId: string,
  storage: AdFreeStorage | null = getBrowserStorage()
): AdFreeSubscription | null {
  if (!isSafeAccountId(accountId)) {
    return null;
  }

  return readAdFreeSubscriptionMap(storage)[accountId] ?? null;
}

function writeAdFreeSubscriptionMap(
  map: AdFreeSubscriptionMap,
  storage: AdFreeStorage | null
) {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(AD_FREE_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

/**
 * A plan is active from its start time until the end of its paid week.
 * Canceling sets canceledAt so the plan will not renew, but access keeps
 * going through currentPeriodEnd.
 */
export function isAdFreeActive(
  subscription: AdFreeSubscription | null | undefined,
  now: Date = new Date()
) {
  if (!subscription) {
    return false;
  }

  const nowTime = now.getTime();
  const startedAt = Date.parse(subscription.startedAt);
  const currentPeriodEnd = Date.parse(subscription.currentPeriodEnd);
  if (
    !Number.isFinite(nowTime) ||
    !Number.isFinite(startedAt) ||
    !Number.isFinite(currentPeriodEnd)
  ) {
    return false;
  }

  return nowTime >= startedAt && nowTime < currentPeriodEnd;
}

/**
 * Free viewers and signed-out visitors see sponsored posts. Active ad-free
 * subscribers see them only after they opt in.
 */
export function shouldShowSponsoredDiscovery(
  subscription: AdFreeSubscription | null | undefined,
  now: Date = new Date()
) {
  return !isAdFreeActive(subscription, now) || Boolean(subscription?.showSponsoredDiscovery);
}

export function startAdFreeSubscription(
  accountId: string,
  now: Date = new Date(),
  storage: AdFreeStorage | null = getBrowserStorage()
): AdFreeSubscription | null {
  if (!storage || !isSafeAccountId(accountId)) {
    return null;
  }

  const startTime = now.getTime();
  if (!Number.isFinite(startTime)) {
    return null;
  }

  const subscriptionId = createSubscriptionId();
  if (!subscriptionId) {
    return null;
  }

  const current = readAdFreeSubscriptionMap(storage);
  const previous = current[accountId];
  const subscription: AdFreeSubscription = {
    accountId,
    subscriptionId,
    plan: AD_FREE_PLAN,
    priceCents: AD_FREE_PRICE_CENTS,
    currency: AD_FREE_CURRENCY,
    startedAt: new Date(startTime).toISOString(),
    currentPeriodEnd: new Date(startTime + AD_FREE_PERIOD_MS).toISOString(),
    canceledAt: null,
    showSponsoredDiscovery: previous?.showSponsoredDiscovery ?? false
  };

  if (
    !isAdFreeSubscription(subscription, accountId) ||
    !writeAdFreeSubscriptionMap({ ...current, [accountId]: subscription }, storage)
  ) {
    return null;
  }

  return subscription;
}

/**
 * Cancels the plan. The paid week is not shortened: isAdFreeActive stays true
 * until currentPeriodEnd, and then the plan ends without renewing.
 */
export function cancelAdFreeSubscription(
  accountId: string,
  now: Date = new Date(),
  storage: AdFreeStorage | null = getBrowserStorage()
): AdFreeSubscription | null {
  if (!storage || !isSafeAccountId(accountId)) {
    return null;
  }

  const nowTime = now.getTime();
  if (!Number.isFinite(nowTime)) {
    return null;
  }

  const current = readAdFreeSubscriptionMap(storage);
  const existing = current[accountId];
  if (!existing) {
    return null;
  }
  if (existing.canceledAt) {
    return existing;
  }

  // Only an active paid week can be canceled. A stale tab at or after the
  // period end leaves the lapsed record as it is.
  const startedAt = Date.parse(existing.startedAt);
  const currentPeriodEnd = Date.parse(existing.currentPeriodEnd);
  if (
    !Number.isFinite(startedAt) ||
    !Number.isFinite(currentPeriodEnd) ||
    nowTime < startedAt ||
    nowTime >= currentPeriodEnd
  ) {
    return null;
  }

  const updated: AdFreeSubscription = {
    ...existing,
    canceledAt: new Date(nowTime).toISOString()
  };
  if (
    !isAdFreeSubscription(updated, accountId) ||
    !writeAdFreeSubscriptionMap({ ...current, [accountId]: updated }, storage)
  ) {
    return null;
  }

  return updated;
}

export function setAdFreeSponsoredDiscovery(
  accountId: string,
  showSponsoredDiscovery: boolean,
  storage: AdFreeStorage | null = getBrowserStorage()
): AdFreeSubscription | null {
  if (!storage || !isSafeAccountId(accountId)) {
    return null;
  }

  const current = readAdFreeSubscriptionMap(storage);
  const existing = current[accountId];
  if (!existing) {
    return null;
  }

  const updated: AdFreeSubscription = {
    ...existing,
    showSponsoredDiscovery
  };
  if (
    !isAdFreeSubscription(updated, accountId) ||
    !writeAdFreeSubscriptionMap({ ...current, [accountId]: updated }, storage)
  ) {
    return null;
  }

  return updated;
}
