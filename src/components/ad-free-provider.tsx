"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import {
  AD_FREE_STORAGE_KEY,
  cancelAdFreeSubscription,
  isAdFreeActive,
  readAdFreeSubscription,
  setAdFreeSponsoredDiscovery,
  shouldShowSponsoredDiscovery,
  startAdFreeSubscription,
  type AdFreeSubscription
} from "@/lib/ad-free";

type AdFreeContextValue = {
  /** True after the signed-in account's stored plan has been read. */
  loaded: boolean;
  subscription: AdFreeSubscription | null;
  isAdFree: boolean;
  showSponsoredDiscovery: boolean;
  startAdFree: () => boolean;
  cancelAdFree: () => boolean;
  setDiscoverySponsored: (show: boolean) => boolean;
};

const AdFreeContext = createContext<AdFreeContextValue | null>(null);

export function AdFreeProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const ownerId = user?.id ?? null;
  const [loadedOwnerId, setLoadedOwnerId] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<AdFreeSubscription | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setSubscription(ownerId ? readAdFreeSubscription(ownerId) : null);
    setLoadedOwnerId(ownerId);
    setNowMs(Date.now());
  }, [ownerId, ready]);

  // Keep separate tabs in step when the plan or Discovery choice changes.
  useEffect(() => {
    if (!ownerId) {
      return;
    }
    const accountId: string = ownerId;

    const syncPlan = (event: StorageEvent) => {
      if (event.key !== AD_FREE_STORAGE_KEY && event.key !== null) {
        return;
      }
      setSubscription(readAdFreeSubscription(accountId));
      setLoadedOwnerId(accountId);
      setNowMs(Date.now());
    };

    window.addEventListener("storage", syncPlan);
    return () => window.removeEventListener("storage", syncPlan);
  }, [ownerId]);

  const currentSubscription = loadedOwnerId === ownerId ? subscription : null;
  const now = new Date(nowMs);
  const isAdFree = Boolean(currentSubscription && isAdFreeActive(currentSubscription, now));
  const showSponsoredDiscovery = shouldShowSponsoredDiscovery(currentSubscription, now);

  // Let ads return as soon as a paid week ends, including canceled plans,
  // while the page stays open.
  useEffect(() => {
    if (!currentSubscription || !isAdFreeActive(currentSubscription)) {
      return;
    }

    const remaining = Date.parse(currentSubscription.currentPeriodEnd) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) {
      return;
    }

    const timer = window.setTimeout(
      () => setNowMs(Date.now()),
      Math.min(remaining + 25, 2_147_483_647)
    );
    return () => window.clearTimeout(timer);
  }, [currentSubscription]);

  const startAdFree = useCallback(() => {
    if (!ownerId) {
      return false;
    }

    const next = startAdFreeSubscription(ownerId);
    if (!next) {
      return false;
    }

    setSubscription(next);
    setLoadedOwnerId(ownerId);
    setNowMs(Date.now());
    return true;
  }, [ownerId]);

  const cancelAdFree = useCallback(() => {
    if (!ownerId) {
      return false;
    }

    const next = cancelAdFreeSubscription(ownerId);
    if (!next) {
      return false;
    }

    setSubscription(next);
    setLoadedOwnerId(ownerId);
    setNowMs(Date.now());
    return true;
  }, [ownerId]);

  const setDiscoverySponsored = useCallback(
    (show: boolean) => {
      if (!ownerId) {
        return false;
      }

      const next = setAdFreeSponsoredDiscovery(ownerId, show);
      if (!next) {
        return false;
      }

      setSubscription(next);
      setLoadedOwnerId(ownerId);
      return true;
    },
    [ownerId]
  );

  const value = useMemo(
    () => ({
      loaded: ready && loadedOwnerId === ownerId,
      subscription: currentSubscription,
      isAdFree,
      showSponsoredDiscovery,
      startAdFree,
      cancelAdFree,
      setDiscoverySponsored
    }),
    [
      currentSubscription,
      isAdFree,
      loadedOwnerId,
      ownerId,
      ready,
      setDiscoverySponsored,
      showSponsoredDiscovery,
      startAdFree,
      cancelAdFree
    ]
  );

  return <AdFreeContext.Provider value={value}>{children}</AdFreeContext.Provider>;
}

export function useAdFree() {
  const context = useContext(AdFreeContext);
  if (!context) {
    throw new Error("useAdFree must be used within AdFreeProvider.");
  }
  return context;
}
