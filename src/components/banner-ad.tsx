"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";

type AdvertisingContextValue = {
  adFree: boolean;
};

const publicAssetsBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const AD_IMAGES = {
  desktopBanner: `${publicAssetsBasePath}/ads/desktop-banner-ad.png`,
  desktopBlock: `${publicAssetsBasePath}/ads/desktop-block-ad.png`,
  mobile: `${publicAssetsBasePath}/ads/mobile-ad.png`
};
const AD_ALT =
  "Spartan War Games: Halo customs, big lobbies, and community game nights. Join the community.";
const AD_URL = "https://discord.gg/2Bbgg6t4V3";

const AdvertisingContext = createContext<AdvertisingContextValue | null>(null);

export function useAdvertising() {
  return useContext(AdvertisingContext);
}

export function AdvertisingProvider({ children, adFree = false }: { children: ReactNode; adFree?: boolean }) {
  return <AdvertisingContext.Provider value={{ adFree }}>{children}</AdvertisingContext.Provider>;
}

export function BannerAd({ placement = "global", blocked = false }: { placement?: string; blocked?: boolean }) {
  const advertising = useAdvertising();
  if (!advertising || advertising.adFree) {
    return null;
  }

  const isTop = placement === "top";

  return (
    <aside className={`banner-ad banner-ad-${placement}`} aria-label="Advertisement">
      <p className="banner-ad-message">
        Ads help keep Nativ running. We keep them unobtrusive and never use pop-up ads.{" "}
        <Link className="banner-ad-adfree-link" href="/settings#ad-free">
          Go ad-free!
        </Link>
      </p>
      <div className="banner-ad-slot">
        {blocked ? (
          <p className="banner-ad-blocked">Nativ relies on advertising to help keep the service running. An ad blocker is preventing this space from supporting Nativ.</p>
        ) : (
          <a
            className="banner-ad-link"
            href={AD_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open the Spartan War Games Discord (opens in a new tab)"
          >
            <picture className="banner-ad-creative">
              <source
                media={isTop ? "(max-width: 800px)" : "(max-width: 1100px)"}
                srcSet={AD_IMAGES.mobile}
              />
              <img
                src={isTop ? AD_IMAGES.desktopBanner : AD_IMAGES.desktopBlock}
                alt={AD_ALT}
              />
            </picture>
          </a>
        )}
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
