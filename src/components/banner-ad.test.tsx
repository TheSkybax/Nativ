import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdvertisingProvider, SidebarAd, TopBannerAd } from "./banner-ad";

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
