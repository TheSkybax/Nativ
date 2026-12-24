import {
  isFounderAdmin,
  type AdminActionResult,
  type AdminActor
} from "./founder-admin";

export const AD_ROTATION_STORAGE_KEY = "nativ-demo-ad-rotation";
export const AD_ROTATION_CHANGED_EVENT = "nativ-ad-rotation-change";

export const BUILTIN_AD_ID = "builtin-spartan-war-games";
export const BUILTIN_AD_NAME = "Spartan War Games";
export const BUILTIN_AD_ALT =
  "Spartan War Games: Halo customs, big lobbies, and community game nights. Join the community.";
export const BUILTIN_AD_URL = "https://discord.gg/2Bbgg6t4V3";

export const DEFAULT_AD_DURATION_HOURS = 1;
export const MIN_AD_DURATION_HOURS = 0.01;
export const MAX_AD_DURATION_HOURS = 24;
export const HOURS_PER_DAY = 24;
export const MS_PER_AD_HOUR = 3_600_000;
export const MAX_ROTATION_ADS = 10;
export const AD_IMAGE_MAX_DATA_URL_LENGTH = 700_000;
export const AD_IMAGE_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const AD_IMAGE_MAX_DIMENSION = 1600;
export const AD_IMAGE_RATIO_TOLERANCE = 0.005;
export const AD_BANNER_MAX_WIDTH = 1920;

const LEGACY_DEFAULT_AD_DURATION_SECONDS = 15;
const AD_NAME_MAX_LENGTH = 60;
const AD_ALT_MAX_LENGTH = 160;
const AD_URL_MAX_LENGTH = 2048;
const AD_ID_PATTERN = /^ad-[a-z0-9][a-z0-9-]{3,59}$/;
const AD_IMAGE_DATA_URL_PATTERN =
  /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i;

export type AdSlotId = "banner" | "sidebar" | "mobile";

export type AdSlotDefinition = {
  id: AdSlotId;
  label: string;
  width: number;
  height: number;
  maxHeight: number;
  exampleWidth: number;
  exampleHeight: number;
  placementNote: string;
  uploadNote: string;
};

export const AD_SLOTS: readonly AdSlotDefinition[] = [
  {
    id: "banner",
    label: "Banner ad",
    width: 728,
    height: 90,
    maxHeight: 90,
    exampleWidth: 1456,
    exampleHeight: 180,
    placementNote:
      "Shows at the top of the site on screens wider than 800 px, up to 90 px tall. The width is capped at the center content column width; the standard size is 728 px wide and 90 px tall.",
    uploadNote:
      "Upload at least 728 × 90 px. At 90 px tall, the ad can be 728 to 1920 px wide, such as 728 × 90 px, 970 × 90 px, or 1456 × 180 px. On the site, the banner can grow up to the center content column width."
  },
  {
    id: "sidebar",
    label: "Sidebar ads",
    width: 300,
    height: 250,
    maxHeight: 750,
    exampleWidth: 600,
    exampleHeight: 500,
    placementNote:
      "Shows at 300 px wide in the left and right sidebar ad spots on screens wider than 1100 px. Ads can be 250 to 750 px tall. All sidebar spots share this slot.",
    uploadNote:
      "Upload at 300 px wide or larger. At 300 px wide, the ad can be 250 to 750 px tall, such as 300 × 250 px, 300 × 500 px, or 300 × 750 px. Larger images with the same ratio are fine, such as 600 × 500 px or 600 × 1500 px."
  },
  {
    id: "mobile",
    label: "Mobile sized ad",
    width: 320,
    height: 50,
    maxHeight: 50,
    exampleWidth: 640,
    exampleHeight: 100,
    placementNote:
      "Shows at 320 × 50 px at the top of the site on screens 800 px wide or less, and in the lower sidebar spot on Following on screens 1100 px wide or less. On Discovery, screens 1100 px wide or less show only the ad directly below the nav bar.",
    uploadNote:
      "Upload at 320 × 50 px or larger with the same ratio, such as 640 × 100 px."
  }
];

export type BuiltinAdminAd = {
  id: typeof BUILTIN_AD_ID;
  kind: "builtin";
  name: string;
  altText: string;
  destinationUrl: string;
  durationHours: number;
  enabled: boolean;
};

export type UploadedAdminAd = {
  id: string;
  kind: "upload";
  name: string;
  altText: string;
  destinationUrl: string;
  imageUrl: string;
  imageWidth?: number;
  imageHeight?: number;
  durationHours: number;
  enabled: boolean;
  createdAt: string;
};

export type PreparedAdImage = {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
};

export type AdminAd = BuiltinAdminAd | UploadedAdminAd;

export type AdRotationSlotState = {
  ads: AdminAd[];
  rotationStartedAt: string;
  updatedAt: string;
  updatedBy?: string;
};

export type AdRotationState = {
  version: 2;
  slots: Record<AdSlotId, AdRotationSlotState>;
};

export type AdRotationSlotInputs = Record<AdSlotId, readonly AdminAd[]>;

export type AdRotationStorage = Pick<Storage, "getItem" | "setItem">;

export type AdDetailInput = {
  name: string;
  altText: string;
  destinationUrl: string;
  durationHours: string | number;
};

export type AdDetailErrors = {
  name?: string;
  altText?: string;
  destinationUrl?: string;
  durationHours?: string;
};

export function isAdSlotId(value: unknown): value is AdSlotId {
  return value === "banner" || value === "sidebar" || value === "mobile";
}

export function getAdSlotDefinition(slot: AdSlotId): AdSlotDefinition {
  return AD_SLOTS.find((definition) => definition.id === slot) ?? AD_SLOTS[0];
}

export function getAdSlotSizeLabel(definition: AdSlotDefinition): string {
  if (definition.id === "banner") {
    return `${definition.width} × ${definition.height} px or wider`;
  }
  return definition.maxHeight > definition.height
    ? `${definition.width} × ${definition.height}–${definition.maxHeight} px`
    : `${definition.width} × ${definition.height} px`;
}

function parseImageDimension(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

function getBrowserStorage(): AdRotationStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function notifyAdRotationChanged() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.dispatchEvent(new Event(AD_ROTATION_CHANGED_EVENT));
  } catch {
    // The saved state still loads on the next read if events are unavailable.
  }
}

export function normalizeAdName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeAdAltText(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function roundAdHours(value: number) {
  return Math.round(value * 100) / 100;
}

export function parseAdDurationHours(value: unknown): number | null {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;

  if (
    !Number.isFinite(number) ||
    number < MIN_AD_DURATION_HOURS ||
    number > MAX_AD_DURATION_HOURS
  ) {
    return null;
  }
  return roundAdHours(number);
}

/** Returns the cleaned http(s) link, an empty string for no link, or null. */
export function normalizeAdDestinationUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed.length > AD_URL_MAX_LENGTH) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function getAdDetailErrors(input: AdDetailInput): AdDetailErrors {
  const errors: AdDetailErrors = {};
  const name = normalizeAdName(input.name);
  const altText = normalizeAdAltText(input.altText);

  if (!name) {
    errors.name = "Enter a name for the ad.";
  } else if (name.length > AD_NAME_MAX_LENGTH) {
    errors.name = `Use ${AD_NAME_MAX_LENGTH} characters or fewer for the name.`;
  }

  if (!altText) {
    errors.altText = "Enter a short description of the image.";
  } else if (altText.length > AD_ALT_MAX_LENGTH) {
    errors.altText = `Use ${AD_ALT_MAX_LENGTH} characters or fewer for the image description.`;
  }

  if (input.destinationUrl.trim() && normalizeAdDestinationUrl(input.destinationUrl) === null) {
    errors.destinationUrl = "Enter a full http or https link, or leave it empty.";
  }

  if (parseAdDurationHours(input.durationHours) === null) {
    errors.durationHours = `Enter a number of hours from ${MIN_AD_DURATION_HOURS} to ${MAX_AD_DURATION_HOURS}.`;
  }

  return errors;
}

/**
 * Checks an image against a slot's required size and ratio. Larger images are
 * allowed when their ratio matches the slot. Slots with a height range accept
 * any image whose height at the slot width stays within that range.
 */
export function getAdImageDimensionError(
  width: number,
  height: number,
  slot: AdSlotId
): string | null {
  const definition = getAdSlotDefinition(slot);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return "That picture could not be read. Try another file.";
  }

  if (definition.maxHeight > definition.height) {
    if (width < definition.width) {
      return `Use an image that is at least ${definition.width} px wide. Larger images with the same ratio are fine.`;
    }

    const heightAtSlotWidth = (height * definition.width) / width;
    if (
      heightAtSlotWidth < definition.height ||
      heightAtSlotWidth > definition.maxHeight
    ) {
      const middleHeight = Math.round(
        (definition.height + definition.maxHeight) / 2
      );
      return `Use an image with a height from ${definition.height} to ${definition.maxHeight} px at ${definition.width} px wide, such as ${definition.width} × ${definition.height} px, ${definition.width} × ${middleHeight} px, or ${definition.width} × ${definition.maxHeight} px.`;
    }

    return null;
  }

  if (definition.id === "banner") {
    if (width < definition.width || height < definition.height) {
      return `Use an image that is at least ${definition.width} × ${definition.height} px. Larger images are fine, up to ${AD_BANNER_MAX_WIDTH} px wide at ${definition.height} px tall.`;
    }

    const widthAtSlotHeight = (width / height) * definition.height;
    if (widthAtSlotHeight < definition.width) {
      return `Use an image that is at least ${definition.width} px wide at ${definition.height} px tall, such as ${definition.width} × ${definition.height} px. Wider images are fine.`;
    }
    if (widthAtSlotHeight > AD_BANNER_MAX_WIDTH) {
      return `Use an image that is no wider than ${AD_BANNER_MAX_WIDTH} px at ${definition.height} px tall, such as ${AD_BANNER_MAX_WIDTH} × ${definition.height} px.`;
    }

    return null;
  }

  const requiredRatio = definition.width / definition.height;
  const imageRatio = width / height;
  const ratioMatches =
    Math.abs(imageRatio - requiredRatio) / requiredRatio <= AD_IMAGE_RATIO_TOLERANCE;

  if (!ratioMatches) {
    return `Use an image with the same ratio as ${definition.width} × ${definition.height} px, such as ${definition.exampleWidth} × ${definition.exampleHeight} px.`;
  }

  if (width < definition.width || height < definition.height) {
    return `Use an image that is at least ${definition.width} × ${definition.height} px. Larger images with the same ratio are fine.`;
  }

  return null;
}

export function isAdImageDataUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= AD_IMAGE_MAX_DATA_URL_LENGTH &&
    AD_IMAGE_DATA_URL_PATTERN.test(value)
  );
}

/** Describes why an ad image file is refused, or null when it is allowed. */
export function getAdImageUploadError(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (
    file.type !== "image/png" &&
    file.type !== "image/jpeg" &&
    file.type !== "image/webp"
  ) {
    return "Choose a PNG, JPG, or WebP image.";
  }

  if (file.size > AD_IMAGE_MAX_FILE_BYTES) {
    return "Choose an image smaller than 10 MB.";
  }

  return null;
}

export function createDefaultBuiltinAd(): BuiltinAdminAd {
  return {
    id: BUILTIN_AD_ID,
    kind: "builtin",
    name: BUILTIN_AD_NAME,
    altText: BUILTIN_AD_ALT,
    destinationUrl: BUILTIN_AD_URL,
    durationHours: DEFAULT_AD_DURATION_HOURS,
    enabled: true
  };
}

function createDefaultSlotState(epoch: string): AdRotationSlotState {
  return {
    ads: [createDefaultBuiltinAd()],
    rotationStartedAt: epoch,
    updatedAt: epoch
  };
}

export function createDefaultAdRotation(): AdRotationState {
  const epoch = new Date(0).toISOString();
  return {
    version: 2,
    slots: {
      banner: createDefaultSlotState(epoch),
      sidebar: createDefaultSlotState(epoch),
      mobile: createDefaultSlotState(epoch)
    }
  };
}

export function createAdminAdId(nowMs = Date.now()) {
  const random = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  return `ad-${nowMs.toString(36)}-${random}`;
}

export function createUploadedAd(
  input: AdDetailInput & {
    imageUrl: string;
    enabled?: boolean;
    imageWidth?: number;
    imageHeight?: number;
  },
  options: { id?: string; createdAt?: string } = {}
): UploadedAdminAd | null {
  if (Object.keys(getAdDetailErrors(input)).length > 0) {
    return null;
  }
  if (!isAdImageDataUrl(input.imageUrl)) {
    return null;
  }
  const hasImageSize =
    input.imageWidth !== undefined || input.imageHeight !== undefined;
  const imageWidth = parseImageDimension(input.imageWidth);
  const imageHeight = parseImageDimension(input.imageHeight);
  if (hasImageSize && (imageWidth === null || imageHeight === null)) {
    return null;
  }

  const durationHours = parseAdDurationHours(input.durationHours);
  const destinationUrl = normalizeAdDestinationUrl(input.destinationUrl);
  if (durationHours === null || destinationUrl === null) {
    return null;
  }

  const id = options.id ?? createAdminAdId();
  if (!AD_ID_PATTERN.test(id)) {
    return null;
  }

  const ad: UploadedAdminAd = {
    id,
    kind: "upload",
    name: normalizeAdName(input.name),
    altText: normalizeAdAltText(input.altText),
    destinationUrl,
    imageUrl: input.imageUrl,
    durationHours,
    enabled: input.enabled ?? true,
    createdAt: options.createdAt ?? new Date().toISOString()
  };
  if (imageWidth !== null && imageHeight !== null) {
    ad.imageWidth = imageWidth;
    ad.imageHeight = imageHeight;
  }
  return ad;
}

function parseLegacyAdDurationHours(value: unknown): number | null {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isInteger(number) || number < 1 || number > 3600) {
    return null;
  }
  if (number === LEGACY_DEFAULT_AD_DURATION_SECONDS) {
    return DEFAULT_AD_DURATION_HOURS;
  }
  return parseAdDurationHours(
    Math.min(MAX_AD_DURATION_HOURS, Math.max(MIN_AD_DURATION_HOURS, number / 3600))
  );
}

function parseStoredAdDurationHours(
  hoursValue: unknown,
  legacySecondsValue: unknown
): number | null {
  const hours = parseAdDurationHours(hoursValue);
  if (hours !== null) {
    return hours;
  }
  if (hoursValue === undefined || hoursValue === null) {
    return parseLegacyAdDurationHours(legacySecondsValue);
  }
  return null;
}

function parseAdminAd(value: unknown): AdminAd | null {
  if (!isPlainObject(value)) {
    return null;
  }

  const durationHours = parseStoredAdDurationHours(
    value.durationHours,
    value.durationSeconds
  );
  if (durationHours === null || typeof value.enabled !== "boolean") {
    return null;
  }

  if (value.kind === "builtin" && value.id === BUILTIN_AD_ID) {
    return {
      ...createDefaultBuiltinAd(),
      durationHours,
      enabled: value.enabled
    };
  }

  if (value.kind !== "upload" || typeof value.id !== "string" || !AD_ID_PATTERN.test(value.id)) {
    return null;
  }

  if (
    typeof value.name !== "string" ||
    typeof value.altText !== "string" ||
    typeof value.destinationUrl !== "string" ||
    typeof value.imageUrl !== "string" ||
    typeof value.createdAt !== "string" ||
    normalizeTimestamp(value.createdAt) === null
  ) {
    return null;
  }

  const imageWidth = parseImageDimension(value.imageWidth);
  const imageHeight = parseImageDimension(value.imageHeight);
  return createUploadedAd(
    {
      name: value.name,
      altText: value.altText,
      destinationUrl: value.destinationUrl,
      durationHours,
      imageUrl: value.imageUrl,
      enabled: value.enabled,
      ...(imageWidth !== null && imageHeight !== null
        ? { imageWidth, imageHeight }
        : {})
    },
    { id: value.id, createdAt: value.createdAt }
  );
}

function parseAdList(rawAds: readonly unknown[]): AdminAd[] {
  let builtin: BuiltinAdminAd | null = null;
  const uploads: UploadedAdminAd[] = [];
  const seenIds = new Set<string>();

  for (const rawAd of rawAds) {
    const ad = parseAdminAd(rawAd);
    if (!ad || seenIds.has(ad.id)) {
      continue;
    }
    if (ad.kind === "builtin") {
      if (builtin) {
        continue;
      }
      builtin = ad;
      seenIds.add(ad.id);
      continue;
    }
    if (uploads.length >= MAX_ROTATION_ADS - 1) {
      break;
    }
    seenIds.add(ad.id);
    uploads.push(ad);
  }

  return [builtin ?? createDefaultBuiltinAd(), ...uploads];
}

function parseSlotState(
  value: unknown,
  fallbackRotationStartedAt: string
): AdRotationSlotState {
  if (!isPlainObject(value) || !Array.isArray(value.ads)) {
    return {
      ads: [createDefaultBuiltinAd()],
      rotationStartedAt: fallbackRotationStartedAt,
      updatedAt: fallbackRotationStartedAt
    };
  }

  const rotationStartedAt =
    normalizeTimestamp(value.rotationStartedAt) ?? fallbackRotationStartedAt;
  const updatedAt = normalizeTimestamp(value.updatedAt) ?? rotationStartedAt;

  return {
    ads: parseAdList(value.ads),
    rotationStartedAt,
    updatedAt,
    ...(typeof value.updatedBy === "string" && value.updatedBy.trim()
      ? { updatedBy: value.updatedBy.trim() }
      : {})
  };
}

export function parseAdRotationState(raw: string | null): AdRotationState {
  if (!raw) {
    return createDefaultAdRotation();
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return createDefaultAdRotation();
    }

    if (isPlainObject(parsed.slots)) {
      const epoch = new Date(0).toISOString();
      const slots = {} as Record<AdSlotId, AdRotationSlotState>;
      for (const definition of AD_SLOTS) {
        slots[definition.id] = parseSlotState(
          parsed.slots[definition.id],
          epoch
        );
      }
      return { version: 2, slots };
    }

    if (Array.isArray(parsed.ads)) {
      // Earlier versions used one shared list of ads. Keep those uploads in
      // the banner slot and give every slot an enabled built-in fallback so no
      // new slot starts empty when the old built-in ad was off.
      const fallbackEpoch = new Date(0).toISOString();
      const legacyAds = parseAdList(parsed.ads);
      const legacyBuiltin = {
        ...(legacyAds.find(
          (ad): ad is BuiltinAdminAd => ad.kind === "builtin"
        ) ?? createDefaultBuiltinAd()),
        enabled: true
      };
      const legacyUploads = legacyAds.filter(
        (ad): ad is UploadedAdminAd => ad.kind === "upload"
      );
      const rotationStartedAt =
        normalizeTimestamp(parsed.rotationStartedAt) ?? fallbackEpoch;
      const updatedAt =
        normalizeTimestamp(parsed.updatedAt) ?? rotationStartedAt;
      const updatedBy =
        typeof parsed.updatedBy === "string" && parsed.updatedBy.trim()
          ? parsed.updatedBy.trim()
          : undefined;
      const meta = {
        rotationStartedAt,
        updatedAt,
        ...(updatedBy ? { updatedBy } : {})
      };

      return {
        version: 2,
        slots: {
          banner: { ads: [{ ...legacyBuiltin }, ...legacyUploads], ...meta },
          sidebar: { ads: [{ ...legacyBuiltin }], ...meta },
          mobile: { ads: [{ ...legacyBuiltin }], ...meta }
        }
      };
    }

    return createDefaultAdRotation();
  } catch {
    return createDefaultAdRotation();
  }
}

export function readAdRotationState(
  storage: AdRotationStorage | null = getBrowserStorage()
): AdRotationState {
  if (!storage) {
    return createDefaultAdRotation();
  }

  try {
    return parseAdRotationState(storage.getItem(AD_ROTATION_STORAGE_KEY));
  } catch {
    return createDefaultAdRotation();
  }
}

export function saveAdRotation(
  slots: AdRotationSlotInputs,
  actor: AdminActor,
  storage: AdRotationStorage | null = getBrowserStorage(),
  now: Date = new Date()
): AdminActionResult<AdRotationState> {
  if (!isFounderAdmin(actor)) {
    return {
      ok: false,
      error: "Only the founder account can change the ad rotation."
    };
  }

  if (!storage) {
    return {
      ok: false,
      error: "This browser could not save the ad rotation. Try again."
    };
  }

  const current = readAdRotationState(storage);
  const nextSlots = {} as Record<AdSlotId, AdRotationSlotState>;

  for (const definition of AD_SLOTS) {
    const slotAds = slots[definition.id];
    if (!Array.isArray(slotAds)) {
      return {
        ok: false,
        error: "The rotation could not be saved. Check the ad details and try again."
      };
    }

    if (slotAds.length > MAX_ROTATION_ADS) {
      return {
        ok: false,
        error: `The ${definition.label} slot allows up to ${MAX_ROTATION_ADS} ads. Remove an ad first.`
      };
    }

    const normalized: AdminAd[] = [];
    const seenIds = new Set<string>();
    let builtinCount = 0;

    for (const ad of slotAds) {
      const parsed = parseAdminAd(ad);
      if (!parsed || seenIds.has(parsed.id)) {
        return {
          ok: false,
          error: "The rotation could not be saved. Check the ad details and try again."
        };
      }
      seenIds.add(parsed.id);
      if (parsed.kind === "builtin") {
        builtinCount += 1;
      }
      normalized.push(parsed);
    }

    if (builtinCount !== 1) {
      return {
        ok: false,
        error: `The built-in ad must stay in the ${definition.label} slot.`
      };
    }

    if (!normalized.some((ad) => ad.enabled)) {
      return {
        ok: false,
        error: `Turn on at least one ad in the ${definition.label} slot before saving.`
      };
    }

    const currentSlot = current.slots[definition.id];
    const unchanged =
      JSON.stringify(currentSlot.ads) === JSON.stringify(normalized);

    nextSlots[definition.id] = {
      ads: normalized,
      rotationStartedAt: unchanged
        ? currentSlot.rotationStartedAt
        : now.toISOString(),
      updatedAt: now.toISOString(),
      updatedBy: actor?.id
    };
  }

  const state: AdRotationState = { version: 2, slots: nextSlots };

  try {
    storage.setItem(AD_ROTATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    return {
      ok: false,
      error: "This browser could not save the ad rotation. Remove an old ad image and try again."
    };
  }

  notifyAdRotationChanged();
  return { ok: true, value: state };
}

export function getRotationCycleHours(
  ads: readonly Pick<AdminAd, "durationHours" | "enabled">[]
) {
  return roundAdHours(
    ads
      .filter((ad) => ad.enabled)
      .reduce((total, ad) => total + ad.durationHours, 0)
  );
}

export function getRotationDayUsage(
  ads: readonly Pick<AdminAd, "durationHours" | "enabled">[]
) {
  const usedHours = getRotationCycleHours(ads);
  return {
    usedHours,
    availableHours: roundAdHours(Math.max(0, HOURS_PER_DAY - usedHours)),
    overByHours: roundAdHours(Math.max(0, usedHours - HOURS_PER_DAY))
  };
}

function getEnabledRotationAds(
  state: Pick<AdRotationSlotState, "ads">
): AdminAd[] {
  return state.ads.filter((ad) => ad.enabled);
}

function getEnabledCycleMs(enabled: readonly AdminAd[]) {
  return enabled.reduce((total, ad) => total + ad.durationHours * MS_PER_AD_HOUR, 0);
}

function getElapsedRotationMs(rotationStartedAt: string, nowMs: number) {
  const startedAt = Date.parse(rotationStartedAt);
  return Number.isFinite(startedAt) ? Math.max(0, nowMs - startedAt) : 0;
}

function findAdAtPosition(enabled: readonly AdminAd[], positionMs: number) {
  let position = positionMs;
  for (const ad of enabled) {
    const durationMs = ad.durationHours * MS_PER_AD_HOUR;
    if (position < durationMs) {
      return { ad, remainingMs: durationMs - position };
    }
    position -= durationMs;
  }
  return null;
}

/**
 * Milliseconds until the next ad in a slot's cycle takes over. Null means the
 * active ad will not change on its own.
 */
export function getMsUntilNextRotationChange(
  state: Pick<AdRotationSlotState, "ads" | "rotationStartedAt">,
  nowMs: number = Date.now()
): number | null {
  const enabled = getEnabledRotationAds(state);
  if (enabled.length <= 1) {
    return null;
  }

  const totalMs = getEnabledCycleMs(enabled);
  if (totalMs <= 0) {
    return null;
  }

  const position =
    getElapsedRotationMs(state.rotationStartedAt, nowMs) % totalMs;
  const remainingMs =
    findAdAtPosition(enabled, position)?.remainingMs ?? 0;
  return Math.max(50, remainingMs + 30);
}

/**
 * Picks the ad that should be on screen for one slot at a moment in that
 * slot's cycle.
 */
export function getActiveRotationAd(
  state: Pick<AdRotationSlotState, "ads" | "rotationStartedAt">,
  nowMs: number = Date.now()
): AdminAd | null {
  const enabled = getEnabledRotationAds(state);
  if (!enabled.length) {
    return null;
  }

  const totalMs = getEnabledCycleMs(enabled);
  if (totalMs <= 0) {
    return enabled[0];
  }

  const position =
    getElapsedRotationMs(state.rotationStartedAt, nowMs) % totalMs;
  return (
    findAdAtPosition(enabled, position)?.ad ?? enabled[enabled.length - 1]
  );
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("That picture could not be read. Try another file."));
      }
    };
    reader.onerror = () =>
      reject(new Error("That picture could not be read. Try another file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("That picture could not be read. Try another file."));
    image.src = src;
  });
}

/**
 * Checks the image ratio and size for the chosen slot, then shrinks and
 * compresses the image so several creatives fit in browser storage.
 */
export async function prepareAdImage(
  file: File,
  slot: AdSlotId = "banner"
): Promise<PreparedAdImage> {
  const uploadError = getAdImageUploadError(file);
  if (uploadError) {
    throw new Error(uploadError);
  }

  const source = await readFileAsDataUrl(file);
  const image = await loadImage(source);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) {
    throw new Error("That picture could not be read. Try another file.");
  }

  const dimensionError = getAdImageDimensionError(width, height, slot);
  if (dimensionError) {
    throw new Error(dimensionError);
  }

  const scale = Math.min(1, AD_IMAGE_MAX_DIMENSION / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("That picture could not be prepared. Try another file.");
  }

  function drawPicture() {
    if (!context) {
      return;
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, targetWidth, targetHeight);
  }

  let prepared = "";
  try {
    drawPicture();
    let format = "image/webp";
    let quality = 0.84;
    prepared = canvas.toDataURL(format, quality);
    if (!prepared.startsWith("data:image/webp")) {
      format = "image/jpeg";
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, targetWidth, targetHeight);
      drawPicture();
      prepared = canvas.toDataURL(format, quality);
    }
    while (
      prepared.length > AD_IMAGE_MAX_DATA_URL_LENGTH &&
      quality > 0.4
    ) {
      quality -= 0.08;
      prepared = canvas.toDataURL(format, quality);
    }
  } catch {
    throw new Error("That picture could not be prepared. Try another file.");
  }

  if (!isAdImageDataUrl(prepared)) {
    throw new Error("That picture is too large. Try a smaller picture.");
  }
  return {
    imageUrl: prepared,
    imageWidth: width,
    imageHeight: height
  };
}
