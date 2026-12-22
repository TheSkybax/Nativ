import { describe, expect, it } from "vitest";
import {
  AD_BANNER_MAX_WIDTH,
  AD_IMAGE_MAX_FILE_BYTES,
  AD_SLOTS,
  BUILTIN_AD_ALT,
  BUILTIN_AD_ID,
  BUILTIN_AD_NAME,
  BUILTIN_AD_URL,
  DEFAULT_AD_DURATION_HOURS,
  MAX_ROTATION_ADS,
  MS_PER_AD_HOUR,
  createDefaultAdRotation,
  createDefaultBuiltinAd,
  createUploadedAd,
  getActiveRotationAd,
  getAdDetailErrors,
  getAdImageDimensionError,
  getAdImageUploadError,
  getAdSlotDefinition,
  getAdSlotSizeLabel,
  getMsUntilNextRotationChange,
  getRotationCycleHours,
  getRotationDayUsage,
  isAdSlotId,
  parseAdDurationHours,
  parseAdRotationState,
  readAdRotationState,
  saveAdRotation,
  type AdRotationSlotInputs,
  type AdRotationStorage,
  type AdRotationState,
  type AdSlotId,
  type AdminAd,
  type UploadedAdminAd
} from "./admin-ads";
import { VERIFIED_DEMO_EMAIL, VERIFIED_DEMO_USER_ID } from "./auth-session";

const founder = { id: VERIFIED_DEMO_USER_ID, email: VERIFIED_DEMO_EMAIL };
const maya = { id: "user-3", email: "maya@nativ.app" };
const now = new Date("2026-12-22T12:00:00.000Z");
const imageUrl = `data:image/png;base64,${"a".repeat(32)}`;

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: AdRotationStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    }
  };
  return { storage, data };
}

function createUpload(
  overrides: Partial<UploadedAdminAd> & { id: string }
): UploadedAdminAd {
  return {
    id: overrides.id,
    kind: "upload",
    name: overrides.name ?? "Trail Gear",
    altText: overrides.altText ?? "Boots on a forest trail",
    destinationUrl: overrides.destinationUrl ?? "https://example.com/trail",
    imageUrl: overrides.imageUrl ?? imageUrl,
    ...(overrides.imageWidth && overrides.imageHeight
      ? { imageWidth: overrides.imageWidth, imageHeight: overrides.imageHeight }
      : {}),
    durationHours: overrides.durationHours ?? 2,
    enabled: overrides.enabled ?? true,
    createdAt: overrides.createdAt ?? now.toISOString()
  };
}

function createSlotInputs(
  overrides: Partial<Record<AdSlotId, readonly AdminAd[]>> = {}
): AdRotationSlotInputs {
  const base = createDefaultAdRotation();
  return {
    banner: overrides.banner ?? base.slots.banner.ads,
    sidebar: overrides.sidebar ?? base.slots.sidebar.ads,
    mobile: overrides.mobile ?? base.slots.mobile.ads
  };
}

describe("ad slot definitions", () => {
  it("defines banner, sidebar, and mobile slots with site sizes and notes", () => {
    expect(
      AD_SLOTS.map((slot) => ({
        id: slot.id,
        label: slot.label,
        width: slot.width,
        height: slot.height,
        maxHeight: slot.maxHeight,
        exampleWidth: slot.exampleWidth,
        exampleHeight: slot.exampleHeight
      }))
    ).toEqual([
      {
        id: "banner",
        label: "Banner ad",
        width: 728,
        height: 90,
        maxHeight: 90,
        exampleWidth: 1456,
        exampleHeight: 180
      },
      {
        id: "sidebar",
        label: "Sidebar ads",
        width: 300,
        height: 250,
        maxHeight: 750,
        exampleWidth: 600,
        exampleHeight: 500
      },
      {
        id: "mobile",
        label: "Mobile sized ad",
        width: 320,
        height: 50,
        maxHeight: 50,
        exampleWidth: 640,
        exampleHeight: 100
      }
    ]);

    expect(AD_SLOTS[0].placementNote).toContain("728 px");
    expect(AD_SLOTS[0].placementNote).toContain("90 px tall");
    expect(AD_SLOTS[0].placementNote).toContain("center content");
    expect(AD_SLOTS[0].placementNote).toContain("800 px");
    expect(AD_SLOTS[0].uploadNote).toContain("728 to 1920 px");
    expect(AD_SLOTS[1].placementNote).toContain("300 px wide");
    expect(AD_SLOTS[1].placementNote).toContain("250 to 750 px");
    expect(AD_SLOTS[1].placementNote).toContain("1100 px");
    expect(AD_SLOTS[2].placementNote).toContain("320 × 50 px");
    expect(AD_SLOTS[2].placementNote).toContain("800 px");
    expect(AD_SLOTS[2].placementNote).toContain("1100 px");
    expect(AD_SLOTS[2].placementNote).toContain("Discovery");
    for (const slot of AD_SLOTS) {
      expect(slot.uploadNote).toContain(`${slot.width} × ${slot.height} px`);
      expect(slot.uploadNote).toContain(
        `${slot.exampleWidth} × ${slot.exampleHeight} px`
      );
    }

    expect(isAdSlotId("banner")).toBe(true);
    expect(isAdSlotId("sidebar")).toBe(true);
    expect(isAdSlotId("mobile")).toBe(true);
    expect(isAdSlotId("other")).toBe(false);
    expect(getAdSlotDefinition("sidebar").width).toBe(300);
    expect(getAdSlotSizeLabel(getAdSlotDefinition("banner"))).toBe(
      "728 × 90 px or wider"
    );
    expect(getAdSlotSizeLabel(getAdSlotDefinition("sidebar"))).toBe(
      "300 × 250–750 px"
    );
    expect(getAdSlotSizeLabel(getAdSlotDefinition("mobile"))).toBe(
      "320 × 50 px"
    );
  });
});

describe("ad image dimension checks", () => {
  it("accepts exact slot sizes and larger images with the same ratio", () => {
    expect(getAdImageDimensionError(728, 90, "banner")).toBeNull();
    expect(getAdImageDimensionError(970, 90, "banner")).toBeNull();
    expect(getAdImageDimensionError(1200, 90, "banner")).toBeNull();
    expect(getAdImageDimensionError(1600, 90, "banner")).toBeNull();
    expect(getAdImageDimensionError(1920, 90, "banner")).toBeNull();
    expect(getAdImageDimensionError(3840, 180, "banner")).toBeNull();
    expect(getAdImageDimensionError(1456, 180, "banner")).toBeNull();
    expect(getAdImageDimensionError(2184, 270, "banner")).toBeNull();
    expect(getAdImageDimensionError(900, 100, "banner")).toBeNull();
    expect(AD_BANNER_MAX_WIDTH).toBe(1920);

    expect(getAdImageDimensionError(300, 250, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(600, 500, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(900, 750, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(300, 500, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(300, 750, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(600, 1500, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(600, 1000, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(300, 300, "sidebar")).toBeNull();
    expect(getAdImageDimensionError(600, 600, "sidebar")).toBeNull();

    expect(getAdImageDimensionError(320, 50, "mobile")).toBeNull();
    expect(getAdImageDimensionError(640, 100, "mobile")).toBeNull();
    expect(getAdImageDimensionError(1280, 200, "mobile")).toBeNull();
  });

  it("rejects wrong ratios", () => {
    const bannerMinSizeError =
      "Use an image that is at least 728 × 90 px. Larger images are fine, up to 1920 px wide at 90 px tall.";
    const bannerWidthError =
      "Use an image that is at least 728 px wide at 90 px tall, such as 728 × 90 px. Wider images are fine.";
    expect(getAdImageDimensionError(300, 250, "banner")).toBe(
      bannerMinSizeError
    );
    const sidebarHeightError =
      "Use an image with a height from 250 to 750 px at 300 px wide, such as 300 × 250 px, 300 × 500 px, or 300 × 750 px.";
    expect(getAdImageDimensionError(728, 90, "sidebar")).toBe(
      sidebarHeightError
    );
    expect(getAdImageDimensionError(300, 249, "sidebar")).toBe(
      sidebarHeightError
    );
    expect(getAdImageDimensionError(300, 751, "sidebar")).toBe(
      sidebarHeightError
    );
    expect(getAdImageDimensionError(600, 1800, "sidebar")).toBe(
      sidebarHeightError
    );
    expect(getAdImageDimensionError(600, 499, "sidebar")).toBe(
      sidebarHeightError
    );
    expect(getAdImageDimensionError(320, 50, "banner")).toBe(
      bannerMinSizeError
    );
    expect(getAdImageDimensionError(300, 250, "mobile")).toBe(
      "Use an image with the same ratio as 320 × 50 px, such as 640 × 100 px."
    );
    expect(getAdImageDimensionError(728, 91, "banner")).toBe(
      bannerWidthError
    );
    expect(getAdImageDimensionError(1024, 1024, "banner")).toBe(
      bannerWidthError
    );
    const bannerMaxWidthError =
      "Use an image that is no wider than 1920 px at 90 px tall, such as 1920 × 90 px.";
    expect(getAdImageDimensionError(8000, 90, "banner")).toBe(
      bannerMaxWidthError
    );
    expect(getAdImageDimensionError(3841, 180, "banner")).toBe(
      bannerMaxWidthError
    );
    expect(getAdImageDimensionError(728, 90, "mobile")).not.toBeNull();
  });

  it("rejects images below the required size and unreadable sizes", () => {
    const bannerMinSizeError =
      "Use an image that is at least 728 × 90 px. Larger images are fine, up to 1920 px wide at 90 px tall.";
    expect(getAdImageDimensionError(364, 45, "banner")).toBe(
      bannerMinSizeError
    );
    expect(getAdImageDimensionError(728, 89, "banner")).toBe(
      bannerMinSizeError
    );
    expect(getAdImageDimensionError(700, 90, "banner")).toBe(
      bannerMinSizeError
    );
    expect(getAdImageDimensionError(150, 125, "sidebar")).toBe(
      "Use an image that is at least 300 px wide. Larger images with the same ratio are fine."
    );
    expect(getAdImageDimensionError(150, 375, "sidebar")).toBe(
      "Use an image that is at least 300 px wide. Larger images with the same ratio are fine."
    );
    expect(getAdImageDimensionError(160, 25, "mobile")).toBe(
      "Use an image that is at least 320 × 50 px. Larger images with the same ratio are fine."
    );
    expect(getAdImageDimensionError(0, 0, "banner")).toBe(
      "That picture could not be read. Try another file."
    );
    expect(getAdImageDimensionError(Number.NaN, 90, "banner")).toBe(
      "That picture could not be read. Try another file."
    );
  });
});

describe("ad detail validation", () => {
  it("accepts valid details and trims empty links", () => {
    expect(
      getAdDetailErrors({
        name: "  Spring   Sale ",
        altText: " Fresh greens on a market stall ",
        destinationUrl: "   ",
        durationHours: " 1.5 "
      })
    ).toEqual({});
    expect(parseAdDurationHours("0.01")).toBe(0.01);
    expect(parseAdDurationHours(24)).toBe(24);
    expect(parseAdDurationHours(" 2.5 ")).toBe(2.5);
    expect(parseAdDurationHours(1.256)).toBe(1.26);
  });

  it("reports missing names and descriptions", () => {
    expect(
      getAdDetailErrors({
        name: " ",
        altText: "",
        destinationUrl: "",
        durationHours: "1"
      })
    ).toEqual({
      name: "Enter a name for the ad.",
      altText: "Enter a short description of the image."
    });

    const longName = getAdDetailErrors({
      name: "a".repeat(61),
      altText: "b".repeat(161),
      destinationUrl: "",
      durationHours: "1"
    });
    expect(longName.name).toBe("Use 60 characters or fewer for the name.");
    expect(longName.altText).toBe(
      "Use 160 characters or fewer for the image description."
    );
  });

  it("allows only http and https destination links", () => {
    for (const url of [
      "javascript:alert(1)",
      "ftp://example.com",
      "/offsite",
      "example.com"
    ]) {
      expect(
        getAdDetailErrors({
          name: "Ad",
          altText: "Ad picture",
          destinationUrl: url,
          durationHours: "1"
        }).destinationUrl
      ).toBe("Enter a full http or https link, or leave it empty.");
    }
    for (const url of [
      "https://example.com",
      "http://example.com/path?x=1#top"
    ]) {
      expect(
        getAdDetailErrors({
          name: "Ad",
          altText: "Ad picture",
          destinationUrl: url,
          durationHours: "1"
        }).destinationUrl
      ).toBeUndefined();
    }
  });

  it("requires hours from 0.01 to 24", () => {
    for (const value of ["", "0", "24.01", "0.001", "-1", "abc", Number.NaN]) {
      expect(
        getAdDetailErrors({
          name: "Ad",
          altText: "Ad picture",
          destinationUrl: "",
          durationHours: value
        }).durationHours
      ).toBe("Enter a number of hours from 0.01 to 24.");
    }
    expect(parseAdDurationHours(0)).toBeNull();
    expect(parseAdDurationHours(25)).toBeNull();
    expect(parseAdDurationHours(Number.NaN)).toBeNull();
  });
});

describe("ad image upload checks", () => {
  it("allows PNG, JPG, and WebP files up to the size limit", () => {
    expect(
      getAdImageUploadError({ name: "a.png", type: "image/png", size: 1200 })
    ).toBeNull();
    expect(
      getAdImageUploadError({ name: "a.jpg", type: "image/jpeg", size: 1200 })
    ).toBeNull();
    expect(
      getAdImageUploadError({ name: "a.webp", type: "image/webp", size: 1200 })
    ).toBeNull();
    expect(
      getAdImageUploadError({
        name: "a.png",
        type: "image/png",
        size: AD_IMAGE_MAX_FILE_BYTES
      })
    ).toBeNull();
  });

  it("rejects other file types and oversized files", () => {
    expect(
      getAdImageUploadError({ name: "a.gif", type: "image/gif", size: 1200 })
    ).toBe("Choose a PNG, JPG, or WebP image.");
    expect(
      getAdImageUploadError({ name: "a.svg", type: "image/svg+xml", size: 1200 })
    ).toBe("Choose a PNG, JPG, or WebP image.");
    expect(
      getAdImageUploadError({
        name: "a.png",
        type: "image/png",
        size: AD_IMAGE_MAX_FILE_BYTES + 1
      })
    ).toBe("Choose an image smaller than 10 MB.");
  });
});

describe("uploaded ad records", () => {
  it("creates a valid uploaded ad with cleaned fields", () => {
    const ad = createUploadedAd(
      {
        name: "  Trail   Gear ",
        altText: " Boots on a trail ",
        destinationUrl: "https://example.com",
        durationHours: "2.5",
        imageUrl
      },
      { id: "ad-trail-1", createdAt: now.toISOString() }
    );

    expect(ad).toEqual({
      id: "ad-trail-1",
      kind: "upload",
      name: "Trail Gear",
      altText: "Boots on a trail",
      destinationUrl: "https://example.com/",
      imageUrl,
      durationHours: 2.5,
      enabled: true,
      createdAt: now.toISOString()
    });
  });

  it("keeps optional image dimensions on uploads", () => {
    const base = {
      name: "Wide banner",
      altText: "A wide banner",
      destinationUrl: "https://example.com",
      durationHours: "1",
      imageUrl
    };
    const wide = createUploadedAd(
      { ...base, imageWidth: 1600, imageHeight: 100 },
      { id: "ad-wide-1", createdAt: now.toISOString() }
    );
    expect(wide).toMatchObject({ imageWidth: 1600, imageHeight: 100 });
    expect(
      createUploadedAd(
        { ...base, imageWidth: 1600 },
        { id: "ad-bad-size-1" }
      )
    ).toBeNull();
    expect(
      createUploadedAd(
        { ...base, imageWidth: 1600, imageHeight: 0 },
        { id: "ad-bad-size-2" }
      )
    ).toBeNull();
  });

  it("refuses bad images, links, and durations", () => {
    const base = {
      name: "Trail Gear",
      altText: "Boots on a trail",
      destinationUrl: "https://example.com",
      durationHours: "2",
      imageUrl
    };
    expect(
      createUploadedAd(
        { ...base, imageUrl: "data:image/svg+xml;base64,PHN2Zz4=" },
        { id: "ad-bad-1" }
      )
    ).toBeNull();
    expect(
      createUploadedAd(
        { ...base, destinationUrl: "javascript:alert(1)" },
        { id: "ad-bad-2" }
      )
    ).toBeNull();
    expect(
      createUploadedAd({ ...base, durationHours: "0" }, { id: "ad-bad-3" })
    ).toBeNull();
    expect(createUploadedAd(base, { id: "bad id" })).toBeNull();
  });
});

describe("ad rotation parsing and storage", () => {
  it("starts with the built-in ad in all three slots", () => {
    const rotation = createDefaultAdRotation();
    expect(rotation.version).toBe(2);
    expect(Object.keys(rotation.slots).sort()).toEqual([
      "banner",
      "mobile",
      "sidebar"
    ]);
    for (const slot of ["banner", "sidebar", "mobile"] as const) {
      expect(rotation.slots[slot].ads).toHaveLength(1);
      expect(rotation.slots[slot].ads[0]).toEqual({
        id: BUILTIN_AD_ID,
        kind: "builtin",
        name: BUILTIN_AD_NAME,
        altText: BUILTIN_AD_ALT,
        destinationUrl: BUILTIN_AD_URL,
        durationHours: DEFAULT_AD_DURATION_HOURS,
        enabled: true
      });
      expect(rotation.slots[slot].rotationStartedAt).toBe(
        new Date(0).toISOString()
      );
    }
    expect(readAdRotationState(null)).toEqual(rotation);
  });

  it("falls back to the built-in ads when stored data is broken", () => {
    expect(parseAdRotationState("not json")).toEqual(createDefaultAdRotation());
    expect(parseAdRotationState('{"slots":"nope"}')).toEqual(
      createDefaultAdRotation()
    );
    expect(parseAdRotationState('{"ads":"nope"}')).toEqual(
      createDefaultAdRotation()
    );
  });

  it("keeps uploaded image dimensions when saving and parsing", () => {
    const { storage } = createMemoryStorage();
    const wide = createUpload({
      id: "ad-wide-1",
      imageWidth: 1600,
      imageHeight: 100
    });
    const result = saveAdRotation(
      createSlotInputs({ banner: [createDefaultBuiltinAd(), wide] }),
      founder,
      storage,
      now
    );
    expect(result.ok).toBe(true);
    expect(readAdRotationState(storage).slots.banner.ads[1]).toMatchObject({
      id: "ad-wide-1",
      imageWidth: 1600,
      imageHeight: 100
    });
  });

  it("keeps valid ads and drops invalid stored entries per slot", () => {
    const upload = createUpload({ id: "ad-trail-1", durationHours: 2.5 });
    const state = createDefaultAdRotation();
    state.slots.banner = {
      ads: [
        { ...createDefaultBuiltinAd(), durationHours: 4, enabled: false },
        upload
      ],
      rotationStartedAt: "2026-12-22T11:00:00.000Z",
      updatedAt: "2026-12-22T11:30:00.000Z",
      updatedBy: founder.id
    };
    state.slots.sidebar = {
      ads: [createDefaultBuiltinAd()],
      rotationStartedAt: now.toISOString(),
      updatedAt: now.toISOString()
    };

    const parsed = parseAdRotationState(
      JSON.stringify({
        ...state,
        slots: {
          ...state.slots,
          banner: {
            ...state.slots.banner,
            ads: [
              ...state.slots.banner.ads,
              { ...upload, id: "ad-trail-1" },
              { ...upload, id: "ad-trail-2", imageUrl: "javascript:alert(1)" },
              { ...upload, id: "ad-trail-3", destinationUrl: "ftp://example.com" },
              { ...upload, id: "bad id" }
            ]
          }
        }
      })
    );

    expect(parsed.slots.banner.ads).toHaveLength(2);
    expect(parsed.slots.banner.ads[0]).toMatchObject({
      id: BUILTIN_AD_ID,
      durationHours: 4,
      enabled: false
    });
    expect(parsed.slots.banner.ads[1]).toMatchObject({
      id: "ad-trail-1",
      durationHours: 2.5
    });
    expect(parsed.slots.banner.rotationStartedAt).toBe(
      "2026-12-22T11:00:00.000Z"
    );
    expect(parsed.slots.banner.updatedBy).toBe(founder.id);
    expect(parsed.slots.sidebar.ads).toHaveLength(1);
    expect(parsed.slots.mobile.ads).toEqual([createDefaultBuiltinAd()]);
  });

  it("migrates the earlier shared rotation into three slots", () => {
    const parsed = parseAdRotationState(
      JSON.stringify({
        version: 1,
        ads: [
          {
            ...createDefaultBuiltinAd(),
            durationHours: undefined,
            durationSeconds: 15
          },
          {
            ...createUpload({ id: "ad-legacy-1" }),
            durationHours: undefined,
            durationSeconds: 1800
          },
          {
            ...createUpload({ id: "ad-legacy-2" }),
            durationHours: undefined,
            durationSeconds: 3600
          }
        ],
        rotationStartedAt: "2026-12-22T11:00:00.000Z",
        updatedAt: "2026-12-22T11:30:00.000Z",
        updatedBy: founder.id
      })
    );

    expect(parsed.version).toBe(2);
    expect(parsed.slots.banner.ads).toHaveLength(3);
    expect(parsed.slots.banner.ads[0].durationHours).toBe(
      DEFAULT_AD_DURATION_HOURS
    );
    expect(parsed.slots.banner.ads[1].durationHours).toBe(0.5);
    expect(parsed.slots.banner.ads[2].durationHours).toBe(1);
    expect(parsed.slots.sidebar.ads).toHaveLength(1);
    expect(parsed.slots.sidebar.ads[0]).toMatchObject({
      kind: "builtin",
      durationHours: DEFAULT_AD_DURATION_HOURS
    });
    expect(parsed.slots.mobile.ads).toHaveLength(1);
    expect(parsed.slots.mobile.ads[0]).toMatchObject({
      kind: "builtin",
      durationHours: DEFAULT_AD_DURATION_HOURS
    });
    expect(parsed.slots.banner.rotationStartedAt).toBe(
      "2026-12-22T11:00:00.000Z"
    );
    expect(parsed.slots.sidebar.rotationStartedAt).toBe(
      "2026-12-22T11:00:00.000Z"
    );
    expect(parsed.slots.mobile.updatedBy).toBe(founder.id);
  });

  it("enables the built-in fallback when migrating a legacy rotation with the built-in off", () => {
    const parsed = parseAdRotationState(
      JSON.stringify({
        version: 1,
        ads: [
          {
            ...createDefaultBuiltinAd(),
            durationHours: undefined,
            durationSeconds: 15,
            enabled: false
          },
          {
            ...createUpload({ id: "ad-legacy-off" }),
            durationHours: undefined,
            durationSeconds: 1800,
            enabled: true
          }
        ],
        rotationStartedAt: "2026-12-22T11:00:00.000Z",
        updatedAt: "2026-12-22T11:30:00.000Z",
        updatedBy: founder.id
      })
    );

    for (const slotId of ["banner", "sidebar", "mobile"] as const) {
      expect(parsed.slots[slotId].ads[0]).toMatchObject({
        id: BUILTIN_AD_ID,
        kind: "builtin",
        durationHours: DEFAULT_AD_DURATION_HOURS,
        enabled: true
      });
      expect(parsed.slots[slotId].ads.some((ad) => ad.enabled)).toBe(true);
    }
    expect(parsed.slots.banner.ads[1]).toMatchObject({
      id: "ad-legacy-off",
      enabled: true
    });
    expect(
      getActiveRotationAd(
        parsed.slots.sidebar,
        Date.parse("2026-12-22T11:05:00.000Z")
      )?.id
    ).toBe(BUILTIN_AD_ID);
  });

  it("restores missing built-in ads and limits uploads in each slot", () => {
    const uploads = Array.from({ length: MAX_ROTATION_ADS + 2 }, (_, index) =>
      createUpload({ id: `ad-extra-${index}` })
    );
    const parsed = parseAdRotationState(
      JSON.stringify({
        version: 2,
        slots: {
          banner: {
            ads: uploads,
            rotationStartedAt: now.toISOString(),
            updatedAt: now.toISOString()
          },
          mobile: {
            ads: [],
            rotationStartedAt: now.toISOString(),
            updatedAt: now.toISOString()
          }
        }
      })
    );

    expect(parsed.slots.banner.ads[0]).toEqual(createDefaultBuiltinAd());
    expect(parsed.slots.banner.ads).toHaveLength(MAX_ROTATION_ADS);
    expect(parsed.slots.banner.ads[1].id).toBe("ad-extra-0");
    expect(parsed.slots.sidebar.ads).toEqual([createDefaultBuiltinAd()]);
    expect(parsed.slots.mobile.ads).toEqual([createDefaultBuiltinAd()]);
  });

  it("lets only the founder save a valid rotation", () => {
    const { storage } = createMemoryStorage();
    const upload = createUpload({ id: "ad-trail-1" });
    const inputs = createSlotInputs({
      banner: [createDefaultBuiltinAd(), upload]
    });

    expect(saveAdRotation(inputs, maya, storage, now)).toEqual({
      ok: false,
      error: "Only the founder account can change the ad rotation."
    });
    expect(storage.getItem("nativ-demo-ad-rotation")).toBeNull();

    const result = saveAdRotation(inputs, founder, storage, now);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected save to pass");
    }
    expect(result.value.version).toBe(2);
    expect(result.value.slots.banner.rotationStartedAt).toBe(now.toISOString());
    expect(result.value.slots.banner.updatedAt).toBe(now.toISOString());
    expect(result.value.slots.banner.updatedBy).toBe(founder.id);
    expect(result.value.slots.banner.ads).toHaveLength(2);
    expect(result.value.slots.banner.ads[0].durationHours).toBe(1);
    expect(result.value.slots.sidebar.ads).toEqual([createDefaultBuiltinAd()]);
    expect(result.value.slots.mobile.ads).toEqual([createDefaultBuiltinAd()]);
    expect(readAdRotationState(storage)).toEqual(result.value);
  });

  it("keeps a slot's rotation start time when only another slot changes", () => {
    const { storage } = createMemoryStorage();
    const upload = createUpload({ id: "ad-trail-1" });
    const first = saveAdRotation(
      createSlotInputs({ banner: [createDefaultBuiltinAd(), upload] }),
      founder,
      storage,
      now
    );
    expect(first.ok).toBe(true);
    if (!first.ok) {
      throw new Error("Expected first save to pass");
    }
    expect(first.value.slots.banner.rotationStartedAt).toBe(now.toISOString());
    expect(first.value.slots.sidebar.rotationStartedAt).toBe(
      new Date(0).toISOString()
    );

    const later = new Date(now.getTime() + 60 * 60 * 1000);
    const second = saveAdRotation(
      createSlotInputs({
        banner: [createDefaultBuiltinAd(), upload],
        mobile: [
          {
            ...createDefaultBuiltinAd(),
            kind: "builtin",
            durationHours: 2
          }
        ]
      }),
      founder,
      storage,
      later
    );
    expect(second.ok).toBe(true);
    if (!second.ok) {
      throw new Error("Expected second save to pass");
    }
    expect(second.value.slots.banner.rotationStartedAt).toBe(
      now.toISOString()
    );
    expect(second.value.slots.mobile.rotationStartedAt).toBe(
      later.toISOString()
    );
    expect(second.value.slots.sidebar.rotationStartedAt).toBe(
      new Date(0).toISOString()
    );
  });

  it("requires one enabled ad and the built-in ad in every slot", () => {
    const { storage } = createMemoryStorage();
    const upload = createUpload({ id: "ad-trail-1" });

    expect(
      saveAdRotation(
        createSlotInputs({
          banner: [{ ...createDefaultBuiltinAd(), enabled: false }]
        }),
        founder,
        storage,
        now
      )
    ).toEqual({
      ok: false,
      error: "Turn on at least one ad in the Banner ad slot before saving."
    });

    expect(
      saveAdRotation(
        createSlotInputs({ mobile: [upload] }),
        founder,
        storage,
        now
      )
    ).toEqual({
      ok: false,
      error: "The built-in ad must stay in the Mobile sized ad slot."
    });

    expect(
      saveAdRotation(
        createSlotInputs({
          sidebar: [createDefaultBuiltinAd(), upload, { ...upload }]
        }),
        founder,
        storage,
        now
      )
    ).toEqual({
      ok: false,
      error: "The rotation could not be saved. Check the ad details and try again."
    });

    expect(
      saveAdRotation(
        createSlotInputs({
          sidebar: [
            createDefaultBuiltinAd(),
            { ...upload, destinationUrl: "javascript:alert(1)" }
          ]
        }),
        founder,
        storage,
        now
      )
    ).toEqual({
      ok: false,
      error: "The rotation could not be saved. Check the ad details and try again."
    });

    const tooMany: AdminAd[] = [
      createDefaultBuiltinAd(),
      ...Array.from({ length: MAX_ROTATION_ADS }, (_, index) =>
        createUpload({ id: `ad-extra-${index}` })
      )
    ];
    expect(
      saveAdRotation(
        createSlotInputs({ banner: tooMany }),
        founder,
        storage,
        now
      )
    ).toEqual({
      ok: false,
      error: `The Banner ad slot allows up to ${MAX_ROTATION_ADS} ads. Remove an ad first.`
    });
  });

  it("reports storage failures and missing storage", () => {
    const failingStorage: AdRotationStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      }
    };
    expect(
      saveAdRotation(
        createSlotInputs(),
        founder,
        failingStorage,
        now
      )
    ).toEqual({
      ok: false,
      error:
        "This browser could not save the ad rotation. Remove an old ad image and try again."
    });
    expect(saveAdRotation(createSlotInputs(), founder, null, now)).toEqual({
      ok: false,
      error: "This browser could not save the ad rotation. Try again."
    });
  });
});

describe("ad rotation day usage and timing", () => {
  const builtin = { ...createDefaultBuiltinAd(), durationHours: 1 };
  const uploadA = createUpload({ id: "ad-a", durationHours: 2 });
  const uploadB = createUpload({ id: "ad-b", durationHours: 3 });

  it("sums only enabled ads in hours", () => {
    expect(
      getRotationCycleHours([
        builtin,
        uploadA,
        { ...uploadB, enabled: false }
      ])
    ).toBe(3);
  });

  it("reports used, available, and over hours for the 24-hour day", () => {
    expect(
      getRotationDayUsage([
        { enabled: true, durationHours: 10 },
        { enabled: true, durationHours: 8 },
        { enabled: false, durationHours: 5 }
      ])
    ).toEqual({ usedHours: 18, availableHours: 6, overByHours: 0 });

    expect(
      getRotationDayUsage([
        { enabled: true, durationHours: 10 },
        { enabled: true, durationHours: 8 },
        { enabled: true, durationHours: 8 }
      ])
    ).toEqual({ usedHours: 26, availableHours: 0, overByHours: 2 });

    expect(
      getRotationDayUsage([
        { enabled: true, durationHours: 12 },
        { enabled: true, durationHours: 12 }
      ])
    ).toEqual({ usedHours: 24, availableHours: 0, overByHours: 0 });

    expect(
      getRotationDayUsage([
        { enabled: true, durationHours: 0.1 },
        { enabled: true, durationHours: 0.2 }
      ])
    ).toEqual({ usedHours: 0.3, availableHours: 23.7, overByHours: 0 });
  });

  it("picks the ad by the shared cycle and wraps around", () => {
    const state = {
      ads: [builtin, uploadA, uploadB],
      rotationStartedAt: "2026-12-22T12:00:00.000Z"
    };
    const start = now.getTime();

    expect(getActiveRotationAd(state, start)?.id).toBe(BUILTIN_AD_ID);
    expect(getActiveRotationAd(state, start + MS_PER_AD_HOUR - 1)?.id).toBe(
      BUILTIN_AD_ID
    );
    expect(getActiveRotationAd(state, start + MS_PER_AD_HOUR)?.id).toBe("ad-a");
    expect(getActiveRotationAd(state, start + 3 * MS_PER_AD_HOUR - 1)?.id).toBe(
      "ad-a"
    );
    expect(getActiveRotationAd(state, start + 3 * MS_PER_AD_HOUR)?.id).toBe(
      "ad-b"
    );
    expect(getActiveRotationAd(state, start + 6 * MS_PER_AD_HOUR - 1)?.id).toBe(
      "ad-b"
    );
    expect(getActiveRotationAd(state, start + 6 * MS_PER_AD_HOUR)?.id).toBe(
      BUILTIN_AD_ID
    );
    expect(getActiveRotationAd(state, start - 5_000)?.id).toBe(BUILTIN_AD_ID);
  });

  it("reports when the next ad in the cycle starts", () => {
    const state = {
      ads: [builtin, uploadA, uploadB],
      rotationStartedAt: now.toISOString()
    };
    const start = now.getTime();

    expect(getMsUntilNextRotationChange(state, start)).toBe(
      MS_PER_AD_HOUR + 30
    );
    expect(
      getMsUntilNextRotationChange(state, start + MS_PER_AD_HOUR)
    ).toBe(2 * MS_PER_AD_HOUR + 30);
    expect(
      getMsUntilNextRotationChange(state, start + 2.5 * MS_PER_AD_HOUR)
    ).toBe(0.5 * MS_PER_AD_HOUR + 30);
    expect(
      getMsUntilNextRotationChange(
        { ads: [builtin], rotationStartedAt: now.toISOString() },
        start
      )
    ).toBeNull();
    expect(
      getMsUntilNextRotationChange(
        {
          ads: [builtin, { ...uploadA, enabled: false }],
          rotationStartedAt: now.toISOString()
        },
        start
      )
    ).toBeNull();
  });

  it("skips disabled ads and handles an empty rotation", () => {
    const state = {
      ads: [builtin, { ...uploadA, enabled: false }, uploadB],
      rotationStartedAt: now.toISOString()
    };
    const start = now.getTime();

    expect(getActiveRotationAd(state, start + MS_PER_AD_HOUR)?.id).toBe("ad-b");
    expect(
      getActiveRotationAd(state, start + 4 * MS_PER_AD_HOUR)?.id
    ).toBe(BUILTIN_AD_ID);
    expect(
      getActiveRotationAd(
        {
          ads: [{ ...builtin, enabled: false }],
          rotationStartedAt: now.toISOString()
        },
        start
      )
    ).toBeNull();
  });
});
