"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ProfileAvatar } from "@/components/profile-avatar";
import { ProfileMusicChoices } from "@/components/profile-music-choices";
import {
  useProfileMusicControls,
  useProfileMusicState
} from "@/components/profile-music-provider";
import { VerifiedSeal } from "@/components/verified-seal";
import {
  getProfileCosmeticStatus,
  getProfileNameColorClassName,
  getProfileCosmeticUnlockDescription,
  getProfileCosmeticUnlockHint,
  getProfileCosmeticUnlockNote,
  getVisibleProfileCosmeticOptions,
  getVisibleProfileNameColorOptions,
  profileNameShineLabel,
  resolveProfileNameColor,
  profileCardsColorOptions,
  profileHeaderBackgroundOptions,
  profilePanelColorOptions,
  profileBackgroundPatternLabels,
  profileCustomizationSectionDetails,
  type ProfileColorOption,
  type ProfileCosmeticEligibility,
  type ProfileCosmeticStatus,
  type ProfileCustomization,
  type ProfileCustomizationSection
} from "@/lib/personalization";
import type { ProfileAccount } from "@/lib/demo-profiles";
import type { ProfileMusicSelection } from "@/lib/profile-music";

type ColorHint = {
  text: string;
  left: number;
  top: number;
  placement: "above" | "below";
};

function getSwatchStyle(swatch: string, effect: "shine" | undefined) {
  return effect === "shine"
    ? { background: swatch, boxShadow: `0 0 6px ${swatch}` }
    : { background: swatch };
}

function ColorChoiceGroup<T extends string>({
  label,
  options,
  selected,
  eligibility,
  showUnlockDetails,
  developerPreview,
  patternEnabled,
  patternScope = "this color",
  initialExpanded = false,
  onTogglePattern,
  onShowHint,
  onHideHint,
  onSelect
}: {
  label: string;
  options: readonly ProfileColorOption<T>[];
  selected: T;
  eligibility: ProfileCosmeticEligibility;
  showUnlockDetails: boolean;
  developerPreview: boolean;
  patternEnabled?: boolean;
  patternScope?: string;
  initialExpanded?: boolean;
  onTogglePattern?: (enabled: boolean) => void;
  onShowHint: (element: HTMLElement, text: string) => void;
  onHideHint: () => void;
  onSelect: (value: T, status: ProfileCosmeticStatus) => void;
}) {
  const [expanded, setExpanded] = useState(initialExpanded);
  const visibleOptions = getVisibleProfileCosmeticOptions(options, eligibility, developerPreview);
  const selectedOption = visibleOptions.find((option) => option.value === selected);
  const patternLabel = selectedOption?.pattern ? profileBackgroundPatternLabels[selectedOption.pattern] : null;
  const sectionId = `customization-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <fieldset className="customization-color-group">
      <legend>
        <button
          className="customization-color-group-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls={`${sectionId}-options`}
          onClick={() => {
            onHideHint();
            setExpanded(!expanded);
          }}
        >
          <span>{label}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={expanded ? "m3 10 5-5 5 5" : "m3 6 5 5 5-5"} />
          </svg>
        </button>
      </legend>
      {!expanded && selectedOption ? (
        <div className="customization-color-group-selection">
          <span className="customization-color-swatch" style={getSwatchStyle(selectedOption.swatch, selectedOption.effect)} aria-hidden="true" />
          <span>{selectedOption.label}</span>
          {selectedOption.effect === "shine" ? <small className="customization-option-effect">{profileNameShineLabel}</small> : null}
          {showUnlockDetails ? (
            <small className={`customization-option-status status-${getProfileCosmeticStatus(selectedOption, eligibility)}`}>
              {getProfileCosmeticStatus(selectedOption, eligibility)}
            </small>
          ) : null}
        </div>
      ) : null}
      {patternLabel && onTogglePattern ? (
        <button
          className="customization-pattern-toggle"
          type="button"
          role="checkbox"
          aria-checked={Boolean(patternEnabled)}
          aria-label={`${patternLabel} pattern`}
          aria-describedby={`${sectionId}-pattern-hint`}
          onClick={() => onTogglePattern(!patternEnabled)}
        >
          <span className="customization-pattern-check" aria-hidden="true">
            <svg viewBox="0 0 12 12" focusable="false">
              <path d="m2.2 6.2 2.4 2.4 5.2-5.3" />
            </svg>
          </span>
          <span className="customization-pattern-copy">
            <strong>{patternLabel} pattern</strong>
            <small id={`${sectionId}-pattern-hint`}>
              {patternEnabled ? `Added to ${patternScope}` : `Optional · tick to add to ${patternScope}`}
            </small>
          </span>
        </button>
      ) : null}
      <div id={`${sectionId}-options`} className="customization-color-options" hidden={!expanded}>
        {visibleOptions.map((option) => {
          const status = getProfileCosmeticStatus(option, eligibility);
          const unlocked = status === "available";
          const statusLabel = status === "unreleased" ? "Unreleased" : status === "locked" ? "Locked" : "Available";
          // Unlock requirements are secret for every account but the founder.
          const unlockDescription = showUnlockDetails
            ? getProfileCosmeticUnlockDescription(option.unlock, eligibility)
            : "";
          const unlockNote = showUnlockDetails
            ? getProfileCosmeticUnlockNote(option, eligibility)
            : "";
          const unlockHint = showUnlockDetails
            ? getProfileCosmeticUnlockHint(option, eligibility)
            : "";
          const effectDescription = option.effect === "shine" ? profileNameShineLabel : "";
          const colorHint = unlockHint
            ? effectDescription
              ? `${unlockHint} · ${effectDescription}`
              : unlockHint
            : "";
          const accessibleStatus = showUnlockDetails
            ? `, ${statusLabel.toLowerCase()}${unlockDescription ? `; ${unlockDescription}` : ""}${unlockNote ? `. ${unlockNote}` : ""}`
            : "";
          return (
            <button
              key={option.value}
              className={`customization-color-option is-${status}`}
              data-cosmetic-status={developerPreview ? status : undefined}
              type="button"
              aria-label={`${option.label}${effectDescription ? `, ${effectDescription.toLowerCase()}` : ""}${accessibleStatus}`}
              aria-pressed={selected === option.value}
              aria-disabled={!unlocked && !developerPreview ? true : undefined}
              onMouseEnter={colorHint ? (event) => onShowHint(event.currentTarget, colorHint) : undefined}
              onMouseLeave={onHideHint}
              onFocus={colorHint ? (event) => onShowHint(event.currentTarget, colorHint) : undefined}
              onBlur={onHideHint}
              onClick={() => {
                if (!unlocked && !developerPreview) {
                  return;
                }
                onSelect(option.value, status);
              }}
            >
              <span className="customization-color-swatch" style={getSwatchStyle(option.swatch, option.effect)} aria-hidden="true" />
              <span>{option.label}</span>
              {effectDescription ? <small className="customization-option-effect">{effectDescription}</small> : null}
              {showUnlockDetails ? (
                <>
                  <small className={`customization-option-status status-${status}`}>{statusLabel}</small>
                  {unlockDescription ? <small className="customization-option-requirement">{unlockDescription}</small> : null}
                  {unlockNote ? <small className="customization-option-note">{unlockNote}</small> : null}
                </>
              ) : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Owner-only look editor. It follows the app's modal behavior: portal, focus
 * trap, Escape, backdrop click, scroll lock and an inert app shell.
 */
export function ProfileCustomizationDialog({
  section,
  account,
  customization,
  nameColor,
  bannerBackground,
  eligibility,
  showUnlockDetails,
  developerPreviewEnabled,
  developerCatalogVisible,
  developerPreviewCustomization,
  musicPromptActive,
  onToggleDeveloperCatalog,
  onClearDeveloperPreview,
  onChooseNameColor,
  onChooseCosmetic,
  onSelectMusic,
  onClose
}: {
  /** When set, the dialog shows only the controls for this profile area. */
  section?: ProfileCustomizationSection;
  account: ProfileAccount;
  customization: ProfileCustomization;
  nameColor: string;
  bannerBackground: string;
  eligibility: ProfileCosmeticEligibility;
  showUnlockDetails: boolean;
  developerPreviewEnabled: boolean;
  developerCatalogVisible: boolean;
  developerPreviewCustomization: Partial<ProfileCustomization>;
  musicPromptActive: boolean;
  onToggleDeveloperCatalog: () => void;
  onClearDeveloperPreview: () => void;
  onChooseNameColor: (nameColor: ProfileCustomization["nameColor"], status: ProfileCosmeticStatus) => void;
  onChooseCosmetic: <K extends keyof ProfileCustomization>(
    key: K,
    value: ProfileCustomization[K],
    status: ProfileCosmeticStatus
  ) => void;
  onSelectMusic: (music: ProfileMusicSelection | null) => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dialogBodyRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const [hint, setHint] = useState<ColorHint | null>(null);
  const { playbackState } = useProfileMusicState();
  const { togglePlayback } = useProfileMusicControls();
  const canUseDeveloperPreview = showUnlockDetails && developerPreviewEnabled;
  const showDeveloperCatalog = canUseDeveloperPreview && developerCatalogVisible;
  const visibleNameColorOptions = getVisibleProfileNameColorOptions(eligibility, showDeveloperCatalog);
  const selectedNameColor = resolveProfileNameColor(customization.nameColor, eligibility);
  const sectionDetails = section ? profileCustomizationSectionDetails[section] : null;
  const showSection = (target: ProfileCustomizationSection) => !section || section === target;

  useEffect(() => {
    if (!hint) {
      return;
    }

    const hideHint = () => setHint(null);
    const scrollContainer = dialogBodyRef.current;
    window.addEventListener("scroll", hideHint, true);
    window.addEventListener("resize", hideHint);
    scrollContainer?.addEventListener("scroll", hideHint);
    return () => {
      window.removeEventListener("scroll", hideHint, true);
      window.removeEventListener("resize", hideHint);
      scrollContainer?.removeEventListener("scroll", hideHint);
    };
  }, [hint]);

  function showColorHint(element: HTMLElement, text: string) {
    const rect = element.getBoundingClientRect();
    const viewportPadding = 12;
    const tooltipHalfWidth = Math.min(135, (window.innerWidth - viewportPadding * 2) / 2);
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, tooltipHalfWidth + viewportPadding),
      window.innerWidth - tooltipHalfWidth - viewportPadding
    );
    const placement = rect.top < 110 ? "below" : "above";
    setHint({
      text,
      left,
      top: placement === "below" ? rect.bottom + 8 : rect.top - 8,
      placement
    });
  }

  function hideColorHint() {
    setHint((current) => (current ? null : current));
  }

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const releaseDialog = useCallback(() => {
    // Remove inert before the parent returns focus to the trigger.
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        releaseDialog();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']"
        )
      ];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (shell && !wasInert) {
        shell.removeAttribute("inert");
      }
      document.body.style.overflow = previousOverflow;
    };
  }, [releaseDialog]);

  // The "Add" music button opens this dialog with the music group expanded.
  // The dialog body owns the scroll, so bring that group into view.
  useEffect(() => {
    if (!musicPromptActive && section !== "music") {
      return;
    }

    const target = document.getElementById("profile-music-customization");
    if (!target) {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  }, [musicPromptActive, section]);

  return createPortal(
    <div className="profile-customization-dialog" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className={`profile-customization-dialog-panel${section ? " is-focused" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-customization-dialog-head">
          <div>
            <p className="eyebrow">{sectionDetails ? "Customize your profile" : "Your look"}</p>
            <h2 id={titleId}>{sectionDetails ? sectionDetails.label : "Customization"}</h2>
          </div>
          <button
            ref={closeButtonRef}
            className="profile-customization-dialog-close"
            type="button"
            aria-label="Close customization"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div ref={dialogBodyRef} className="profile-customization-dialog-body" tabIndex={0} aria-label="Customization options">
          {!section || section === "name" || section === "header" ? (
          <div className="customization-preview-row">
            <div
              className="customization-header-preview"
              data-profile-header-theme={customization.background}
              style={{ background: bannerBackground }}
              role="img"
              aria-label={`Profile header preview for ${account.displayName}`}
            >
              <div className="customization-header-identity">
                <ProfileAvatar
                  className="customization-preview-avatar"
                  userId={account.id}
                  fallback={account.avatar}
                />
                <span className="customization-preview-name">
                  <strong className={getProfileNameColorClassName(selectedNameColor) || undefined} style={{ color: nameColor }}>{account.displayName}</strong>
                  {account.verified ? (
                    <VerifiedSeal
                      className="profile-verified-seal"
                      variant={account.verificationType ?? "standard"}
                      userId={account.id}
                    />
                  ) : null}
                </span>
              </div>
              <div className="customization-header-actions" aria-hidden="true">
                <span className="customization-preview-action">Edit profile</span>
                <span className="customization-preview-action">Customize</span>
              </div>
            </div>
          </div>
          ) : null}
          {canUseDeveloperPreview ? (
            <button
              className="profile-action subtle-action developer-catalog-toggle"
              type="button"
              aria-expanded={developerCatalogVisible}
              aria-controls="developer-cosmetic-catalog"
              onClick={onToggleDeveloperCatalog}
            >
              {developerCatalogVisible ? "Hide developer preview controls" : "Show developer preview controls"}
            </button>
          ) : null}
          <div className="customization-color-groups" id="developer-cosmetic-catalog">
            {showSection("name") ? (
              <ColorChoiceGroup
                label="Profile name"
                options={visibleNameColorOptions}
                selected={selectedNameColor}
                eligibility={eligibility}
                showUnlockDetails={showUnlockDetails}
                developerPreview={showDeveloperCatalog}
                initialExpanded={section === "name"}
                onShowHint={showColorHint}
                onHideHint={hideColorHint}
                onSelect={onChooseNameColor}
              />
            ) : null}
            {showSection("header") ? (
              <ColorChoiceGroup
                label="Header color, buttons, and comments"
                options={profileHeaderBackgroundOptions}
                selected={customization.background}
                eligibility={eligibility}
                showUnlockDetails={showUnlockDetails}
                developerPreview={showDeveloperCatalog}
                patternEnabled={customization.backgroundPattern}
                patternScope="profile banner"
                initialExpanded={section === "header"}
                onTogglePattern={(enabled) => onChooseCosmetic("backgroundPattern", enabled, "available")}
                onShowHint={showColorHint}
                onHideHint={hideColorHint}
                onSelect={(background, status) => onChooseCosmetic("background", background, status)}
              />
            ) : null}
            {showSection("panel") ? (
              <ColorChoiceGroup
                label="Main panels (profile and site)"
                options={profilePanelColorOptions}
                selected={customization.profilePanelColor}
                eligibility={eligibility}
                showUnlockDetails={showUnlockDetails}
                developerPreview={showDeveloperCatalog}
                patternEnabled={customization.profilePanelPattern}
                patternScope="panels"
                initialExpanded={section === "panel"}
                onTogglePattern={(enabled) => onChooseCosmetic("profilePanelPattern", enabled, "available")}
                onShowHint={showColorHint}
                onHideHint={hideColorHint}
                onSelect={(profilePanelColor, status) => onChooseCosmetic("profilePanelColor", profilePanelColor, status)}
              />
            ) : null}
            {showSection("cards") ? (
              <ColorChoiceGroup
                label="Cards and divs (profile and site)"
                options={profileCardsColorOptions}
                selected={customization.profileCardsColor}
                eligibility={eligibility}
                showUnlockDetails={showUnlockDetails}
                developerPreview={showDeveloperCatalog}
                patternEnabled={customization.profileCardsPattern}
                patternScope="cards"
                initialExpanded={section === "cards"}
                onTogglePattern={(enabled) => onChooseCosmetic("profileCardsPattern", enabled, "available")}
                onShowHint={showColorHint}
                onHideHint={hideColorHint}
                onSelect={(profileCardsColor, status) => onChooseCosmetic("profileCardsColor", profileCardsColor, status)}
              />
            ) : null}
            {showSection("music") ? (
              <ProfileMusicChoices
                key={section === "music" ? "music-focused" : musicPromptActive ? "music-prompted" : "music-collapsed"}
                selected={customization.music}
                initialExpanded={section === "music" || musicPromptActive}
                onPreviewStart={() => {
                  // Pause the profile song so the preview is the only sound.
                  if (playbackState === "playing") {
                    togglePlayback();
                  }
                }}
                onSelect={onSelectMusic}
              />
            ) : null}
          </div>
          {showDeveloperCatalog ? (
            <div className="customization-developer-preview" role="status">
              <strong>Local developer catalog preview</strong>
              <span>Available choices update this page only. Unreleased choices are temporary visual previews; they do not unlock cosmetics or award rewards.</span>
              {Object.keys(developerPreviewCustomization).length > 0 ? (
                <button type="button" className="text-button" onClick={onClearDeveloperPreview}>
                  Clear temporary previews
                </button>
              ) : null}
            </div>
          ) : null}
          <p className="customization-demo-note">
            {sectionDetails
              ? sectionDetails.note
              : showUnlockDetails
                ? "Every color is unlocked for the Founder account. Each option shows its unlock rule. Rare colors can add an optional pattern. Header colors tint your comments. Main panel colors theme main panels, ad spaces, and input boxes. Card colors theme posts, cards, and sidebar boxes across Nativ. Changes reset when the page is refreshed."
                : "Rare colors can add an optional pattern. Header colors tint your comments. Main panel colors theme main panels, ad spaces, and input boxes. Card colors theme posts, cards, and sidebar boxes across Nativ. Changes reset when the page is refreshed."}
          </p>
        </div>
        <div className="profile-customization-dialog-actions">
          <button className="profile-action light-action customization-save" type="button" onClick={releaseDialog}>
            {sectionDetails ? "Done" : "Save"}
          </button>
        </div>
      </div>
      {hint ? (
        <div
          className={`customization-color-tooltip is-${hint.placement}`}
          style={{ left: hint.left, top: hint.top }}
          aria-hidden="true"
        >
          {hint.text}
        </div>
      ) : null}
    </div>,
    document.body
  );
}
