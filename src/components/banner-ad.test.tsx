import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  createDefaultBuiltinAd,
  createUploadedAd
} from "../lib/admin-ads";
import {
  AdvertisingProvider,
  getBannerAdDisplayMetrics,
  getBannerAdSlotPresentation,
  SidebarAd,
  TopBannerAd
} from "./banner-ad";

describe("BannerAd", () => {
  it("puts a Go ad-free link in the message of every ad placement", () => {
    const markup = renderToStaticMarkup(
      <AdvertisingProvider>
        <TopBannerAd />
        <SidebarAd placement="following-left" />
        <SidebarAd placement="following-right" />
        <SidebarAd placement="discovery-left" />
        <SidebarAd placement="discovery-right" />
      </AdvertisingProvider>
    );

    expect(markup.match(/Ads help keep Nativ running\./g)).toHaveLength(5);
    expect(markup.match(/>Go ad-free!</g)).toHaveLength(5);
    expect(markup.match(/href="\/settings#ad-free"/g)).toHaveLength(5);
  });

  it("uses the built-in picture for the banner and sidebar slots", () => {
    const markup = renderToStaticMarkup(
      <AdvertisingProvider>
        <TopBannerAd />
        <SidebarAd placement="following-right" />
      </AdvertisingProvider>
    );

    expect(
      markup.match(/<img[^>]*src="[^"]*desktop-banner-ad\.png"[^>]*>/g)
    ).toHaveLength(1);
    expect(
      markup.match(/<img[^>]*src="[^"]*desktop-block-ad\.png"[^>]*>/g)
    ).toHaveLength(1);
  });

  it("sizes wide uploaded banners from their image ratio", () => {
    const builtin = createDefaultBuiltinAd();
    expect(getBannerAdDisplayMetrics(builtin)).toEqual({
      width: 728,
      height: 90
    });

    const base = {
      name: "Wide banner",
      altText: "A wide banner test ad",
      destinationUrl: "",
      durationHours: 1,
      imageUrl: `data:image/png;base64,${"a".repeat(32)}`
    };
    const wide = createUploadedAd(
      { ...base, imageWidth: 1200, imageHeight: 90 },
      { id: "ad-wide-1" }
    );
    expect(wide).not.toBeNull();
    expect(getBannerAdDisplayMetrics(wide)).toEqual({
      width: 1200,
      height: 90
    });

    const large = createUploadedAd(
      { ...base, imageWidth: 1600, imageHeight: 100 },
      { id: "ad-wide-2" }
    );
    expect(getBannerAdDisplayMetrics(large)).toEqual({
      width: 1440,
      height: 90
    });

    const widest = createUploadedAd(
      { ...base, imageWidth: 1920, imageHeight: 90 },
      { id: "ad-wide-3" }
    );
    expect(getBannerAdDisplayMetrics(widest)).toEqual({
      width: 1920,
      height: 90
    });

    const legacy = createUploadedAd(base, { id: "ad-legacy-1" });
    expect(getBannerAdDisplayMetrics(legacy)).toEqual({
      width: 728,
      height: 90
    });
  });

  it("marks uploaded sidebar ads for tall rendering with the slot height limits", () => {
    const upload = createUploadedAd({
      name: "Tall sidebar ad",
      altText: "A tall sidebar test ad",
      destinationUrl: "",
      durationHours: 1,
      imageUrl: `data:image/png;base64,${"a".repeat(32)}`
    });
    expect(upload).not.toBeNull();

    const sidebarUpload = getBannerAdSlotPresentation("sidebar", upload);
    expect(sidebarUpload.className).toBe("banner-ad-slot is-sidebar-upload");
    expect(sidebarUpload.style).toEqual({
      "--ad-sidebar-min-height": "250px",
      "--ad-sidebar-max-height": "750px"
    });
    expect(
      getBannerAdSlotPresentation("sidebar", createDefaultBuiltinAd()).className
    ).toBe("banner-ad-slot");
    expect(getBannerAdSlotPresentation("banner", upload).className).toBe(
      "banner-ad-slot"
    );
  });

  it("hides the ad and its message when the viewer is ad-free", () => {
    const markup = renderToStaticMarkup(
      <AdvertisingProvider adFree>
        <TopBannerAd />
        <SidebarAd placement="discovery-left" />
      </AdvertisingProvider>
    );

    expect(markup).toBe("");
  });
});
