"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { AuthSession } from "@/lib/auth-session";
import {
  AD_ROTATION_STORAGE_KEY,
  AD_SLOTS,
  DEFAULT_AD_DURATION_HOURS,
  HOURS_PER_DAY,
  MAX_AD_DURATION_HOURS,
  MAX_ROTATION_ADS,
  MIN_AD_DURATION_HOURS,
  createUploadedAd,
  getAdDetailErrors,
  getAdImageUploadError,
  getAdSlotDefinition,
  getAdSlotSizeLabel,
  getRotationDayUsage,
  parseAdDurationHours,
  prepareAdImage,
  readAdRotationState,
  roundAdHours,
  saveAdRotation,
  type AdDetailErrors,
  type AdRotationSlotInputs,
  type AdRotationState,
  type AdSlotDefinition,
  type AdSlotId,
  type AdminAd,
  type BuiltinAdminAd,
  type UploadedAdminAd
} from "@/lib/admin-ads";

const publicAssetsBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const BUILTIN_PREVIEW_IMAGES: Record<AdSlotId, string> = {
  banner: `${publicAssetsBasePath}/ads/desktop-banner-ad.png`,
  sidebar: `${publicAssetsBasePath}/ads/desktop-block-ad.png`,
  mobile: `${publicAssetsBasePath}/ads/mobile-ad.png`
};
const DAY_COLORS = [
  "#39c5b2",
  "#e5b943",
  "#6ea8fe",
  "#e07a5f",
  "#b388eb",
  "#58c4dd",
  "#8ac926",
  "#ff9f68",
  "#f06eaa",
  "#c9d1d9"
];

type BuiltinDraftAd = Omit<BuiltinAdminAd, "durationHours"> & {
  durationInput: string;
};
type UploadDraftAd = Omit<UploadedAdminAd, "durationHours"> & {
  durationInput: string;
};
type RotationDraftAd = BuiltinDraftAd | UploadDraftAd;
type SlotDrafts = Record<AdSlotId, RotationDraftAd[]>;
type UploadErrors = AdDetailErrors & { image?: string };

type DraftDayEntry = {
  id: string;
  name: string;
  hours: number;
  visibleHours: number;
  color: string;
};

function formatAdHours(hours: number) {
  return String(roundAdHours(hours));
}

function getUploadImageHint(definition: AdSlotDefinition) {
  if (definition.id === "banner") {
    return `${definition.label}: at least ${definition.width} × ${definition.height} px. At ${definition.height} px tall, ads can be ${definition.width} to 1920 px wide. On the site, the width is capped at the center content column. PNG, JPG, or WebP, up to 10 MB.`;
  }
  if (definition.maxHeight > definition.height) {
    return `${definition.label}: ${definition.width} px wide, with a height from ${definition.height} to ${definition.maxHeight} px at that width. Larger images with the same ratio are fine. PNG, JPG, or WebP, up to 10 MB.`;
  }
  return `${definition.label}: ${definition.width} × ${definition.height} px or larger at the same ratio. PNG, JPG, or WebP, up to 10 MB.`;
}

function toDraftAd(ad: AdminAd): RotationDraftAd {
  const { durationHours, ...rest } = ad;
  return { ...rest, durationInput: String(durationHours) };
}

function toSlotDrafts(state: AdRotationState): SlotDrafts {
  const drafts = {} as SlotDrafts;
  for (const definition of AD_SLOTS) {
    drafts[definition.id] = state.slots[definition.id].ads.map(toDraftAd);
  }
  return drafts;
}

function buildAdFromDraft(
  ad: RotationDraftAd,
  durationHours: number
): AdminAd {
  if (ad.kind === "builtin") {
    return {
      id: ad.id,
      kind: "builtin",
      name: ad.name,
      altText: ad.altText,
      destinationUrl: ad.destinationUrl,
      durationHours,
      enabled: ad.enabled
    };
  }
  return {
    id: ad.id,
    kind: "upload",
    name: ad.name,
    altText: ad.altText,
    destinationUrl: ad.destinationUrl,
    imageUrl: ad.imageUrl,
    ...(ad.imageWidth && ad.imageHeight
      ? { imageWidth: ad.imageWidth, imageHeight: ad.imageHeight }
      : {}),
    durationHours,
    enabled: ad.enabled,
    createdAt: ad.createdAt
  };
}

function getDraftDayView(draftAds: readonly RotationDraftAd[]) {
  const activeDraftAds = draftAds.filter((ad) => ad.enabled);
  const dayUsage = getRotationDayUsage(
    draftAds.map((ad) => ({
      enabled: ad.enabled,
      durationHours: parseAdDurationHours(ad.durationInput) ?? 0
    }))
  );
  const hasInvalidDraftDuration = activeDraftAds.some(
    (ad) => parseAdDurationHours(ad.durationInput) === null
  );

  let consumedDayHours = 0;
  const dayEntries = activeDraftAds.flatMap((ad, index): DraftDayEntry[] => {
    const hours = parseAdDurationHours(ad.durationInput);
    if (hours === null) {
      return [];
    }
    const startHours = consumedDayHours;
    consumedDayHours = roundAdHours(consumedDayHours + hours);
    return [
      {
        id: ad.id,
        name: ad.name,
        hours,
        visibleHours: Math.max(0, Math.min(hours, HOURS_PER_DAY - startHours)),
        color: DAY_COLORS[index % DAY_COLORS.length]
      }
    ];
  });

  const dayAriaLabel =
    dayUsage.usedHours === 0
      ? "No active ad time in the 24-hour day. 24h available."
      : dayUsage.overByHours > 0
        ? `Ads use ${formatAdHours(dayUsage.usedHours)}h of the 24-hour day. Over by ${formatAdHours(dayUsage.overByHours)}h.`
        : `Ads use ${formatAdHours(dayUsage.usedHours)}h of the 24-hour day. ${formatAdHours(dayUsage.availableHours)}h available.`;

  return {
    activeDraftAds,
    dayUsage,
    hasInvalidDraftDuration,
    dayEntries,
    visibleDayEntries: dayEntries.filter((entry) => entry.visibleHours > 0),
    dayAriaLabel
  };
}

function AdDayGraphic({ draftAds }: { draftAds: readonly RotationDraftAd[] }) {
  const view = getDraftDayView(draftAds);

  return (
    <div className="founder-admin-day">
      <div className="founder-admin-day-head">
        <div>
          <h4>24-hour day</h4>
          <p className="founder-admin-section-copy">
            Live view of the time active ads use in one day.
          </p>
        </div>
        <div className="founder-admin-day-stats" aria-live="polite">
          <span className="founder-admin-day-stat is-used">
            <strong>{formatAdHours(view.dayUsage.usedHours)}h</strong> used
          </span>
          <span className="founder-admin-day-stat is-available">
            <strong>{formatAdHours(view.dayUsage.availableHours)}h</strong> available
          </span>
        </div>
      </div>
      <div
        className={`founder-admin-day-track${view.dayUsage.overByHours > 0 ? " is-over" : ""}`}
        role="img"
        aria-label={view.dayAriaLabel}
      >
        {view.visibleDayEntries.map((entry) => (
          <span
            key={entry.id}
            className="founder-admin-day-segment"
            style={{
              width: `${(entry.visibleHours / HOURS_PER_DAY) * 100}%`,
              background: entry.color
            }}
            title={`${entry.name}: ${formatAdHours(entry.hours)}h`}
          />
        ))}
        {view.dayUsage.availableHours > 0 ? (
          <span
            className="founder-admin-day-available"
            style={{
              width: `${(view.dayUsage.availableHours / HOURS_PER_DAY) * 100}%`
            }}
          >
            <span>Available {formatAdHours(view.dayUsage.availableHours)}h</span>
          </span>
        ) : null}
      </div>
      <div className="founder-admin-day-ticks" aria-hidden="true">
        <span>0h</span>
        <span>6h</span>
        <span>12h</span>
        <span>18h</span>
        <span>24h</span>
      </div>
      {view.dayUsage.overByHours > 0 ? (
        <p className="founder-admin-day-over" role="status">
          The active ads use {formatAdHours(view.dayUsage.usedHours)}h, which is{" "}
          {formatAdHours(view.dayUsage.overByHours)}h over a 24-hour day.
        </p>
      ) : null}
      {view.hasInvalidDraftDuration ? (
        <p className="founder-admin-day-hint">
          Enter valid times for all active ads to count them in the day bar.
        </p>
      ) : null}
      {view.dayEntries.length > 0 ? (
        <ul
          className="founder-admin-day-legend"
          aria-label="Active ad time in the 24-hour day"
        >
          {view.dayEntries.map((entry) => (
            <li key={entry.id}>
              <span
                className="founder-admin-day-swatch"
                style={{ background: entry.color }}
              />
              <span className="founder-admin-day-name">{entry.name}</span>
              <strong>{formatAdHours(entry.hours)}h</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="founder-admin-day-hint">
          Turn on at least one ad with a valid time to add it to the day bar.
        </p>
      )}
    </div>
  );
}

export function AdRotationSection({ user }: { user: AuthSession }) {
  const [rotationEditor, setRotationEditor] = useState(() => {
    const initial = readAdRotationState();
    return { rotation: initial, draftSlots: toSlotDrafts(initial) };
  });
  const { rotation, draftSlots } = rotationEditor;
  const [saveNotice, setSaveNotice] = useState("");
  const [saveError, setSaveError] = useState("");

  const [uploadSlot, setUploadSlot] = useState<AdSlotId>("banner");
  const [uploadName, setUploadName] = useState("");
  const [uploadAltText, setUploadAltText] = useState("");
  const [uploadDestinationUrl, setUploadDestinationUrl] = useState("");
  const [uploadDuration, setUploadDuration] = useState(
    String(DEFAULT_AD_DURATION_HOURS)
  );
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadErrors, setUploadErrors] = useState<UploadErrors>({});
  const [uploadFormError, setUploadFormError] = useState("");
  const [uploading, setUploading] = useState(false);
  const uploadingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedUploadSlot = getAdSlotDefinition(uploadSlot);

  useEffect(() => {
    function syncRotation() {
      const next = readAdRotationState();
      setRotationEditor({ rotation: next, draftSlots: toSlotDrafts(next) });
      setSaveError("");
      setSaveNotice("Loaded the latest saved ad rotation.");
      setUploadFormError("");
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === null || event.key === AD_ROTATION_STORAGE_KEY) {
        syncRotation();
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const hasRotationChanges = useMemo(() => {
    return AD_SLOTS.some((definition) => {
      const drafts = draftSlots[definition.id];
      const savedAds = rotation.slots[definition.id].ads;
      if (drafts.length !== savedAds.length) {
        return true;
      }
      return drafts.some((draft, index) => {
        const saved = savedAds[index];
        return (
          !saved ||
          saved.id !== draft.id ||
          saved.enabled !== draft.enabled ||
          saved.durationHours !== parseAdDurationHours(draft.durationInput)
        );
      });
    });
  }, [draftSlots, rotation.slots]);

  function applyRotationState(next: AdRotationState) {
    setRotationEditor({ rotation: next, draftSlots: toSlotDrafts(next) });
  }

  function updateSlotDrafts(
    slotId: AdSlotId,
    updater: (current: RotationDraftAd[]) => RotationDraftAd[]
  ) {
    setRotationEditor((current) => ({
      ...current,
      draftSlots: {
        ...current.draftSlots,
        [slotId]: updater(current.draftSlots[slotId])
      }
    }));
    setSaveError("");
    setSaveNotice("");
  }

  function updateDraftDuration(
    slotId: AdSlotId,
    adId: string,
    durationInput: string
  ) {
    updateSlotDrafts(slotId, (current) =>
      current.map((ad) => (ad.id === adId ? { ...ad, durationInput } : ad))
    );
  }

  function updateDraftEnabled(
    slotId: AdSlotId,
    adId: string,
    enabled: boolean
  ) {
    updateSlotDrafts(slotId, (current) =>
      current.map((ad) => (ad.id === adId ? { ...ad, enabled } : ad))
    );
  }

  function handleRemoveDraftAd(slotId: AdSlotId, adId: string) {
    updateSlotDrafts(slotId, (current) =>
      current.filter((ad) => ad.kind === "builtin" || ad.id !== adId)
    );
  }

  function prepareDraftSlotsForSave(): { slots: AdRotationSlotInputs } | { error: string } {
    const slots = {} as Record<AdSlotId, AdminAd[]>;
    for (const definition of AD_SLOTS) {
      const ads: AdminAd[] = [];
      for (const draft of draftSlots[definition.id]) {
        const durationHours = parseAdDurationHours(draft.durationInput);
        if (durationHours === null) {
          return {
            error: `Enter a number of hours from ${MIN_AD_DURATION_HOURS} to ${MAX_AD_DURATION_HOURS} for ${draft.name} in the ${definition.label} slot.`
          };
        }
        ads.push(buildAdFromDraft(draft, durationHours));
      }
      slots[definition.id] = ads;
    }
    return { slots };
  }

  function handleSaveRotation() {
    const prepared = prepareDraftSlotsForSave();
    if ("error" in prepared) {
      setSaveNotice("");
      setSaveError(prepared.error);
      return;
    }

    const result = saveAdRotation(prepared.slots, user);
    if (!result.ok) {
      setSaveNotice("");
      setSaveError(result.error);
      return;
    }

    applyRotationState(result.value);
    setSaveError("");
    setSaveNotice("Saved the ad rotation.");
  }

  function clearUploadError(field: keyof UploadErrors) {
    setUploadErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
    setUploadFormError("");
  }

  async function handleUploadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploadingRef.current) {
      return;
    }
    setUploadFormError("");
    setSaveError("");
    const details = {
      name: uploadName,
      altText: uploadAltText,
      destinationUrl: uploadDestinationUrl,
      durationHours: uploadDuration
    };
    const errors: UploadErrors = { ...getAdDetailErrors(details) };
    const fileError = uploadFile
      ? getAdImageUploadError(uploadFile)
      : "Choose an image to upload.";
    if (fileError) {
      errors.image = fileError;
    }

    if (draftSlots[uploadSlot].length >= MAX_ROTATION_ADS) {
      setUploadErrors(errors);
      setUploadFormError(
        `The ${selectedUploadSlot.label} slot allows up to ${MAX_ROTATION_ADS} ads. Remove an ad first.`
      );
      return;
    }

    const prepared = prepareDraftSlotsForSave();
    if ("error" in prepared) {
      setUploadErrors(errors);
      setUploadFormError(
        "Fix the ad times in the rotation list before uploading."
      );
      setSaveNotice("");
      setSaveError(prepared.error);
      return;
    }

    setUploadErrors(errors);
    if (Object.keys(errors).length > 0 || !uploadFile) {
      return;
    }

    const durationHours = parseAdDurationHours(uploadDuration);
    if (durationHours === null) {
      return;
    }

    uploadingRef.current = true;
    setUploading(true);
    try {
      const preparedImage = await prepareAdImage(uploadFile, uploadSlot);
      const newAd = createUploadedAd(
        {
          name: uploadName,
          altText: uploadAltText,
          destinationUrl: uploadDestinationUrl,
          durationHours,
          imageUrl: preparedImage.imageUrl,
          imageWidth: preparedImage.imageWidth,
          imageHeight: preparedImage.imageHeight
        },
        { createdAt: new Date().toISOString() }
      );
      if (!newAd) {
        setUploadErrors({
          image: "That picture could not be added. Try another file."
        });
        return;
      }

      const result = saveAdRotation(
        {
          ...prepared.slots,
          [uploadSlot]: [...prepared.slots[uploadSlot], newAd]
        },
        user
      );
      if (!result.ok) {
        setUploadFormError(result.error);
        return;
      }

      applyRotationState(result.value);
      setUploadErrors({});
      setUploadFormError("");
      setSaveError("");
      setSaveNotice(`Added ${newAd.name} to the ${selectedUploadSlot.label} slot.`);
      setUploadName("");
      setUploadAltText("");
      setUploadDestinationUrl("");
      setUploadDuration(String(DEFAULT_AD_DURATION_HOURS));
      setUploadFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      setUploadErrors((current) => ({
        ...current,
        image:
          error instanceof Error
            ? error.message
            : "That picture could not be added. Try another file."
      }));
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  }

  return (
    <section
      className="panel founder-admin-section"
      aria-labelledby="ad-rotation-heading"
    >
      <div className="founder-admin-section-head">
        <div>
          <p className="eyebrow">Advertising</p>
          <h2 id="ad-rotation-heading">Ad rotation</h2>
          <p className="founder-admin-section-copy">
            The site has three ad slots. Each slot has its own rotation and
            shares one cycle across its ad spots. Each ad shows for its set time
            in hours, from {MIN_AD_DURATION_HOURS} to {MAX_AD_DURATION_HOURS},
            and the 24-hour day bar updates as you edit the times.
          </p>
        </div>
        <div className="founder-admin-rotation-save-box">
          <button
            type="button"
            className="primary-action founder-admin-save"
            onClick={handleSaveRotation}
            disabled={!hasRotationChanges}
          >
            Save rotation
          </button>
          <span className="founder-admin-rotation-status">
            {hasRotationChanges ? "Unsaved changes" : "All changes saved"}
          </span>
        </div>
      </div>

      {saveError ? (
        <p className="founder-admin-error" role="alert">
          {saveError}
        </p>
      ) : null}
      {saveNotice ? (
        <p className="founder-admin-saved" role="status">
          {saveNotice}
        </p>
      ) : null}

      <div className="founder-admin-ad-slots">
        {AD_SLOTS.map((definition) => {
          const slotDrafts = draftSlots[definition.id];
          const view = getDraftDayView(slotDrafts);

          return (
            <article
              key={definition.id}
              className="founder-admin-ad-slot"
              aria-labelledby={`ad-slot-${definition.id}-heading`}
            >
              <div className="founder-admin-ad-slot-head">
                <div>
                  <p className="founder-admin-slot-kicker">Slot</p>
                  <h3 id={`ad-slot-${definition.id}-heading`}>
                    {definition.label}
                  </h3>
                  <p className="founder-admin-ad-slot-note">
                    {definition.placementNote}
                  </p>
                  <p className="founder-admin-ad-slot-note is-size">
                    {definition.uploadNote}
                  </p>
                </div>
                <span className="pill soft founder-admin-slot-size">
                  {getAdSlotSizeLabel(definition)}
                </span>
              </div>

              <AdDayGraphic draftAds={slotDrafts} />

              <ul className="founder-admin-ad-list">
                {slotDrafts.map((ad) => (
                  <li key={ad.id} className="founder-admin-ad-row">
                    <div
                      className={`founder-admin-ad-preview${definition.id === "banner" ? " is-banner" : definition.id === "sidebar" ? " is-sidebar" : ""}`}
                    >
                      {ad.kind === "builtin" ? (
                        <img src={BUILTIN_PREVIEW_IMAGES[definition.id]} alt="" />
                      ) : (
                        <img src={ad.imageUrl} alt="" />
                      )}
                    </div>
                    <div className="founder-admin-ad-copy">
                      <strong>{ad.name}</strong>
                      <span>
                        {ad.kind === "builtin"
                          ? "Built-in ad · uses the built-in picture for this slot"
                          : ad.destinationUrl
                            ? "Uploaded ad · opens a link"
                            : "Uploaded ad · no link"}
                      </span>
                      {ad.kind === "upload" ? (
                        <button
                          className="text-button founder-admin-ad-remove"
                          type="button"
                          onClick={() =>
                            handleRemoveDraftAd(definition.id, ad.id)
                          }
                          aria-label={`Remove ${ad.name} from the ${definition.label} slot`}
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                    <label className="founder-admin-ad-enabled">
                      <input
                        type="checkbox"
                        checked={ad.enabled}
                        onChange={(event) =>
                          updateDraftEnabled(
                            definition.id,
                            ad.id,
                            event.target.checked
                          )
                        }
                      />
                      In rotation
                    </label>
                    <label className="founder-admin-ad-time">
                      <span>Hours</span>
                      <input
                        type="number"
                        min={MIN_AD_DURATION_HOURS}
                        max={MAX_AD_DURATION_HOURS}
                        step={0.01}
                        value={ad.durationInput}
                        onChange={(event) =>
                          updateDraftDuration(
                            definition.id,
                            ad.id,
                            event.target.value
                          )
                        }
                        aria-label={`Time in rotation for ${ad.name} in the ${definition.label} slot in hours`}
                      />
                    </label>
                  </li>
                ))}
              </ul>

              <p className="founder-admin-rotation-summary">
                {view.activeDraftAds.length === 0
                  ? "No ads are turned on in this slot."
                  : `${view.activeDraftAds.length} active ${view.activeDraftAds.length === 1 ? "ad" : "ads"} · ${formatAdHours(view.dayUsage.usedHours)}h per rotation${view.dayUsage.overByHours > 0 ? ` · ${formatAdHours(view.dayUsage.overByHours)}h over a 24h day` : ""}`}
              </p>
            </article>
          );
        })}
      </div>

      <div className="founder-admin-upload">
        <h3>Upload a new ad image</h3>
        <p className="founder-admin-section-copy">
          PNG, JPG, or WebP up to 10 MB. Match the size and ratio shown for the
          chosen slot. Wider banner and larger matching-ratio images are fine.
          The image is scaled to fit the slot.
        </p>
        <form
          className="founder-admin-upload-form"
          onSubmit={handleUploadSubmit}
          noValidate
        >
          <div className="founder-admin-upload-grid">
            <label className="founder-admin-field" htmlFor="founder-admin-ad-name">
              Ad name
              <input
                id="founder-admin-ad-name"
                type="text"
                maxLength={60}
                value={uploadName}
                onChange={(event) => {
                  setUploadName(event.target.value);
                  clearUploadError("name");
                }}
                aria-invalid={Boolean(uploadErrors.name)}
                aria-describedby={uploadErrors.name ? "founder-admin-ad-name-error" : undefined}
                placeholder="Example: Winter market"
              />
              {uploadErrors.name ? (
                <span className="founder-admin-field-error" id="founder-admin-ad-name-error" role="alert">
                  {uploadErrors.name}
                </span>
              ) : null}
            </label>

            <label className="founder-admin-field" htmlFor="founder-admin-ad-slot">
              Ad slot
              <select
                id="founder-admin-ad-slot"
                value={uploadSlot}
                onChange={(event) => {
                  setUploadSlot(event.target.value as AdSlotId);
                  clearUploadError("image");
                }}
              >
                {AD_SLOTS.map((definition) => (
                  <option key={definition.id} value={definition.id}>
                    {definition.label} · {getAdSlotSizeLabel(definition)}
                  </option>
                ))}
              </select>
              <span className="founder-admin-hint">
                {selectedUploadSlot.placementNote} {selectedUploadSlot.uploadNote}
              </span>
            </label>

            <label className="founder-admin-field" htmlFor="founder-admin-ad-image">
              Image
              <input
                ref={fileInputRef}
                id="founder-admin-ad-image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setUploadFile(file);
                  clearUploadError("image");
                }}
                aria-invalid={Boolean(uploadErrors.image)}
                aria-describedby={
                  uploadErrors.image
                    ? "founder-admin-ad-image-error"
                    : "founder-admin-ad-image-hint"
                }
              />
              <span className="founder-admin-hint" id="founder-admin-ad-image-hint">
                {getUploadImageHint(selectedUploadSlot)}
              </span>
              {uploadErrors.image ? (
                <span className="founder-admin-field-error" id="founder-admin-ad-image-error" role="alert">
                  {uploadErrors.image}
                </span>
              ) : null}
            </label>

            <label className="founder-admin-field" htmlFor="founder-admin-ad-alt">
              Image description (alt text)
              <input
                id="founder-admin-ad-alt"
                type="text"
                maxLength={160}
                value={uploadAltText}
                onChange={(event) => {
                  setUploadAltText(event.target.value);
                  clearUploadError("altText");
                }}
                aria-invalid={Boolean(uploadErrors.altText)}
                aria-describedby={uploadErrors.altText ? "founder-admin-ad-alt-error" : undefined}
                placeholder="Describe what the image shows"
              />
              {uploadErrors.altText ? (
                <span className="founder-admin-field-error" id="founder-admin-ad-alt-error" role="alert">
                  {uploadErrors.altText}
                </span>
              ) : null}
            </label>

            <label className="founder-admin-field" htmlFor="founder-admin-ad-url">
              Destination link (optional)
              <input
                id="founder-admin-ad-url"
                type="url"
                value={uploadDestinationUrl}
                onChange={(event) => {
                  setUploadDestinationUrl(event.target.value);
                  clearUploadError("destinationUrl");
                }}
                aria-invalid={Boolean(uploadErrors.destinationUrl)}
                aria-describedby={
                  uploadErrors.destinationUrl
                    ? "founder-admin-ad-url-error"
                    : "founder-admin-ad-url-hint"
                }
                placeholder="https://example.com"
              />
              <span className="founder-admin-hint" id="founder-admin-ad-url-hint">
                Leave empty to show the image without a link.
              </span>
              {uploadErrors.destinationUrl ? (
                <span className="founder-admin-field-error" id="founder-admin-ad-url-error" role="alert">
                  {uploadErrors.destinationUrl}
                </span>
              ) : null}
            </label>

            <label className="founder-admin-field" htmlFor="founder-admin-ad-duration">
              Time in rotation (hours)
              <input
                id="founder-admin-ad-duration"
                type="number"
                min={MIN_AD_DURATION_HOURS}
                max={MAX_AD_DURATION_HOURS}
                step={0.01}
                value={uploadDuration}
                onChange={(event) => {
                  setUploadDuration(event.target.value);
                  clearUploadError("durationHours");
                }}
                aria-invalid={Boolean(uploadErrors.durationHours)}
                aria-describedby={
                  uploadErrors.durationHours
                    ? "founder-admin-ad-duration-error"
                    : undefined
                }
              />
              {uploadErrors.durationHours ? (
                <span className="founder-admin-field-error" id="founder-admin-ad-duration-error" role="alert">
                  {uploadErrors.durationHours}
                </span>
              ) : null}
            </label>
          </div>

          {uploadFormError ? (
            <p className="founder-admin-error" role="alert">
              {uploadFormError}
            </p>
          ) : null}

          <div className="founder-admin-upload-actions">
            <button type="submit" className="primary-action" disabled={uploading}>
              {uploading ? "Preparing image…" : "Upload and add to rotation"}
            </button>
            <span className="founder-admin-hint">
              The new ad is added to the selected slot when you upload it.
            </span>
          </div>
        </form>
      </div>
    </section>
  );
}
