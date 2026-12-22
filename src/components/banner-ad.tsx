"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode
} from "react";
import {
  AD_ROTATION_CHANGED_EVENT,
  AD_ROTATION_STORAGE_KEY,
  BUILTIN_AD_ALT,
  BUILTIN_AD_NAME,
  createDefaultAdRotation,
  getActiveRotationAd,
  getAdSlotDefinition,
  getMsUntilNextRotationChange,
  parseAdRotationState,
  type AdRotationState,
  type AdSlotId,
  type AdminAd
} from "../lib/admin-ads";

type AdvertisingContextValue = {
  adFree: boolean;
};

const publicAssetsBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const AD_IMAGES: Record<AdSlotId, string> = {
  banner: `${publicAssetsBasePath}/ads/desktop-banner-ad.png`,
  sidebar: `${publicAssetsBasePath}/ads/desktop-block-ad.png`,
  mobile: `${publicAssetsBasePath}/ads/mobile-ad.png`
};

const AdvertisingContext = createContext<AdvertisingContextValue | null>(null);

const SERVER_ROTATION = createDefaultAdRotation();
let cachedRotationRaw: string | null | undefined;
let cachedRotationState: AdRotationState = SERVER_ROTATION;

function getRotationSnapshot(): AdRotationState {
  if (typeof window === "undefined") {
    return SERVER_ROTATION;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(AD_ROTATION_STORAGE_KEY);
  } catch {
    raw = null;
  }

  if (raw !== cachedRotationRaw) {
    cachedRotationRaw = raw;
    cachedRotationState = parseAdRotationState(raw);
  }
  return cachedRotationState;
}

function subscribeToRotation(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === AD_ROTATION_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(AD_ROTATION_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(AD_ROTATION_CHANGED_EVENT, onStoreChange);
  };
}

function useAdRotation() {
  return useSyncExternalStore(
    subscribeToRotation,
    getRotationSnapshot,
    () => SERVER_ROTATION
  );
}

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => {};
      }
      const media = window.matchMedia(query);
      const handleChange = () => onStoreChange();
      media.addEventListener("change", handleChange);
      window.addEventListener("resize", handleChange);
      return () => {
        media.removeEventListener("change", handleChange);
        window.removeEventListener("resize", handleChange);
      };
    },
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(query).matches,
    () => false
  );
}

function getSlotForPlacement(
  placement: string,
  topIsMobile: boolean,
  sideRailsStacked: boolean
): AdSlotId {
  if (placement === "top") {
    return topIsMobile ? "mobile" : "banner";
  }
  if (placement === "following-right" || placement === "discovery-left") {
    return sideRailsStacked ? "mobile" : "sidebar";
  }
  return "sidebar";
}

export function useAdvertising() {
  return useContext(AdvertisingContext);
}

export function getBannerAdDisplayMetrics(activeAd: AdminAd | null): {
  width: number;
  height: number;
} {
  const definition = getAdSlotDefinition("banner");
  if (
    activeAd?.kind === "upload" &&
    activeAd.imageWidth &&
    activeAd.imageHeight
  ) {
    const widthAtSlotHeight =
      (activeAd.imageWidth / activeAd.imageHeight) * definition.height;
    if (
      Number.isFinite(widthAtSlotHeight) &&
      widthAtSlotHeight >= definition.width
    ) {
      return {
        width: Math.round(widthAtSlotHeight * 100) / 100,
        height: definition.height
      };
    }
  }
  return { width: definition.width, height: definition.height };
}

export function getBannerAdSlotPresentation(
  slotId: AdSlotId,
  activeAd: AdminAd | null
): { className: string; style?: CSSProperties } {
  if (slotId !== "sidebar" || activeAd?.kind !== "upload") {
    return { className: "banner-ad-slot" };
  }

  const sidebar = getAdSlotDefinition("sidebar");
  return {
    className: "banner-ad-slot is-sidebar-upload",
    style: {
      "--ad-sidebar-min-height": `${sidebar.height}px`,
      "--ad-sidebar-max-height": `${sidebar.maxHeight}px`
    } as CSSProperties
  };
}

export function AdvertisingProvider({ children, adFree = false }: { children: ReactNode; adFree?: boolean }) {
  return <AdvertisingContext.Provider value={{ adFree }}>{children}</AdvertisingContext.Provider>;
}

export function BannerAd({ placement = "global", blocked = false }: { placement?: string; blocked?: boolean }) {
  const advertising = useAdvertising();
  const rotation = useAdRotation();
  const topIsMobile = useMediaQuery("(max-width: 800px)");
  const sideRailsStacked = useMediaQuery("(max-width: 1100px)");
  const slotId = getSlotForPlacement(placement, topIsMobile, sideRailsStacked);
  const slotState = rotation.slots[slotId];
  const [rotationNow, setRotationNow] = useState(() => Date.now());

  useEffect(() => {
    let timeout: number | undefined;

    function tick() {
      const nowMs = Date.now();
      setRotationNow(nowMs);
      const delay = getMsUntilNextRotationChange(slotState, nowMs);
      if (delay !== null) {
        timeout = window.setTimeout(tick, delay);
      }
    }

    tick();
    return () => {
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }
    };
  }, [slotState]);

  if (!advertising || advertising.adFree) {
    return null;
  }

  const activeAd = getActiveRotationAd(slotState, rotationNow);
  const slotPresentation = getBannerAdSlotPresentation(slotId, activeAd);
  const bannerMetrics =
    placement === "top" && slotId === "banner"
      ? getBannerAdDisplayMetrics(activeAd)
      : null;
  const topBannerStyle = bannerMetrics
    ? ({
        "--ad-banner-active-width": `${bannerMetrics.width}px`,
        "--ad-banner-active-ratio": `${bannerMetrics.width} / ${bannerMetrics.height}`
      } as CSSProperties)
    : undefined;

  return (
    <aside
      className={`banner-ad banner-ad-${placement}`}
      style={topBannerStyle}
      aria-label="Advertisement"
    >
      <p className="banner-ad-message">
        Ads help keep Nativ running. We keep them unobtrusive and never use pop-up ads.{" "}
        <Link className="banner-ad-adfree-link" href="/settings#ad-free">
          Go ad-free!
        </Link>
      </p>
      <div
        className={slotPresentation.className}
        style={slotPresentation.style}
      >
        {blocked ? (
          <p className="banner-ad-blocked">Nativ relies on advertising to help keep the service running. An ad blocker is preventing this space from supporting Nativ.</p>
        ) : activeAd?.kind === "builtin" ? (
          <a
            className="banner-ad-link"
            href={activeAd.destinationUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open the ${BUILTIN_AD_NAME} Discord (opens in a new tab)`}
          >
            <span className="banner-ad-creative">
              <img src={AD_IMAGES[slotId]} alt={BUILTIN_AD_ALT} />
            </span>
          </a>
        ) : activeAd?.kind === "upload" && activeAd.destinationUrl ? (
          <a
            className="banner-ad-link"
            href={activeAd.destinationUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${activeAd.name} (opens in a new tab)`}
          >
            <span className="banner-ad-creative">
              <img src={activeAd.imageUrl} alt={activeAd.altText} />
            </span>
          </a>
        ) : activeAd?.kind === "upload" ? (
          <span className="banner-ad-creative">
            <img src={activeAd.imageUrl} alt={activeAd.altText} />
          </span>
        ) : null}
      </div>
    </aside>
  );
}

export function TopBannerAd() {
  return <BannerAd placement="top" />;
}

export function SidebarAd({ placement }: { placement: string }) {
  return <BannerAd placement={placement} />;
}
