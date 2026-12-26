"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeIcon } from "@/components/badge-icon";
import { ProfileAvatar } from "@/components/profile-avatar";
import { ProfileMusicChoices } from "@/components/profile-music-choices";
import {
  useProfileMusicControls,
  useProfileMusicState
} from "@/components/profile-music-provider";
import { VerifiedSeal } from "@/components/verified-seal";
import {
  getBadge,
  getLockedProfileBadges,
  getProfileCosmeticStatus,
  getVisibleProfileCosmeticOptions,
  profileCardsColorOptions,
  profileHeaderBackgroundOptions,
  profileNameColorOptions,
  profilePanelColorOptions,
  type ProfileColorOption,
  type ProfileCosmeticEligibility,
  type ProfileCosmeticStatus,
  type ProfileCosmeticUnlock,
  type ProfileCustomization
} from "@/lib/personalization";
import type { ProfileAccount } from "@/lib/demo-profiles";
import type { ProfileMusicSelection } from "@/lib/profile-music";

function ColorChoiceGroup<T extends string>({
  label,
  options,
  selected,
  eligibility,
  developerPreview,
  onSelect
}: {
  label: string;
  options: readonly ProfileColorOption<T>[];
  selected: T;
  eligibility: ProfileCosmeticEligibility;
  developerPreview: boolean;
  onSelect: (value: T, status: ProfileCosmeticStatus) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visibleOptions = getVisibleProfileCosmeticOptions(options, eligibility, developerPreview);
  const selectedOption = visibleOptions.find((option) => option.value === selected);
  const sectionId = `customization-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  function getUnlockDescription(unlock: ProfileCosmeticUnlock | undefined) {
    if (!unlock) {
      return "";
    }

    switch (unlock.method) {
      case "earned-badge":
        return `Requires ${getBadge(unlock.badgeSlug).label}`;
      case "event-eligibility":
        return "Requires event eligibility";
      case "free-promotion":
        return "Requires an explicit free promotion grant";
      case "account-age":
        return `Requires an account age of ${unlock.days} days`;
    }
  }

  return (
    <fieldset className="customization-color-group">
      <legend>
        <button
          className="customization-color-group-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls={`${sectionId}-options`}
          onClick={() => setExpanded(!expanded)}
        >
          <span>{label}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={expanded ? "m3 10 5-5 5 5" : "m3 6 5 5 5-5"} />
          </svg>
        </button>
      </legend>
      {!expanded && selectedOption ? (
        <div className="customization-color-group-selection">
          <span className="customization-color-swatch" style={{ background: selectedOption.swatch }} aria-hidden="true" />
          <span>{selectedOption.label}</span>
          {developerPreview ? (
            <small className={`customization-option-status status-${getProfileCosmeticStatus(selectedOption, eligibility)}`}>
              {getProfileCosmeticStatus(selectedOption, eligibility)}
            </small>
          ) : null}
        </div>
      ) : null}
      <div id={`${sectionId}-options`} className="customization-color-options" hidden={!expanded}>
        {visibleOptions.map((option) => {
          const status = getProfileCosmeticStatus(option, eligibility);
          const unlocked = status === "available";
          const statusLabel = status === "unreleased" ? "Unreleased" : status === "locked" ? "Locked" : "Available";
          const unlockDescription = getUnlockDescription(option.unlock);
          const accessibleStatus = developerPreview
            ? `, ${statusLabel.toLowerCase()}${unlockDescription ? `; ${unlockDescription}` : ""}`
            : "";
          return (
            <button
              key={option.value}
              className={`customization-color-option${developerPreview ? ` is-${status}` : ""}`}
              data-cosmetic-status={developerPreview ? status : undefined}
              type="button"
              aria-label={`${option.label}${accessibleStatus}`}
              aria-pressed={selected === option.value}
              disabled={!unlocked && !developerPreview}
              onClick={() => onSelect(option.value, status)}
            >
              <span className="customization-color-swatch" style={{ background: option.swatch }} aria-hidden="true" />
              <span>{option.label}</span>
              {developerPreview ? (
                <>
                  <small className={`customization-option-status status-${status}`}>{statusLabel}</small>
                  {unlockDescription ? <small className="customization-option-requirement">{unlockDescription}</small> : null}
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
  account,
  customization,
  nameColor,
  bannerBackground,
  eligibility,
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
  account: ProfileAccount;
  customization: ProfileCustomization;
  nameColor: string;
  bannerBackground: string;
  eligibility: ProfileCosmeticEligibility;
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
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const { playbackState } = useProfileMusicState();
  const { togglePlayback } = useProfileMusicControls();
  const showDeveloperCatalog = developerPreviewEnabled && developerCatalogVisible;
  const lockedBadges = showDeveloperCatalog
    ? getLockedProfileBadges(eligibility.earnedBadgeSlugs)
    : [];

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
    if (!musicPromptActive) {
      return;
    }

    const target = document.getElementById("profile-music-customization");
    if (!target) {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  }, [musicPromptActive]);

  return createPortal(
    <div className="profile-customization-dialog" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="profile-customization-dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-customization-dialog-head">
          <div>
            <p className="eyebrow">Your look</p>
            <h2 id={titleId}>Customization</h2>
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
        <div className="profile-customization-dialog-body" tabIndex={0} aria-label="Customization options">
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
                  <strong style={{ color: nameColor }}>{account.displayName}</strong>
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
          {developerPreviewEnabled ? (
            <button
              className="profile-action subtle-action developer-catalog-toggle"
              type="button"
              aria-expanded={developerCatalogVisible}
              aria-controls="developer-cosmetic-catalog"
              onClick={onToggleDeveloperCatalog}
            >
              {developerCatalogVisible ? "Hide locked options and badges" : "Show locked options and badges"}
            </button>
          ) : null}
          <div className="customization-color-groups" id="developer-cosmetic-catalog">
            <ColorChoiceGroup
              label="Profile name"
              options={profileNameColorOptions}
              selected={customization.nameColor}
              eligibility={eligibility}
              developerPreview={showDeveloperCatalog}
              onSelect={onChooseNameColor}
            />
            <ColorChoiceGroup
              label="Profile header color and buttons"
              options={profileHeaderBackgroundOptions}
              selected={customization.background}
              eligibility={eligibility}
              developerPreview={showDeveloperCatalog}
              onSelect={(background, status) => onChooseCosmetic("background", background, status)}
            />
            <ColorChoiceGroup
              label="Main profile panel"
              options={profilePanelColorOptions}
              selected={customization.profilePanelColor}
              eligibility={eligibility}
              developerPreview={showDeveloperCatalog}
              onSelect={(profilePanelColor, status) => onChooseCosmetic("profilePanelColor", profilePanelColor, status)}
            />
            <ColorChoiceGroup
              label="About, Badges, and Daily Picture panels"
              options={profileCardsColorOptions}
              selected={customization.profileCardsColor}
              eligibility={eligibility}
              developerPreview={showDeveloperCatalog}
              onSelect={(profileCardsColor, status) => onChooseCosmetic("profileCardsColor", profileCardsColor, status)}
            />
            <ProfileMusicChoices
              key={musicPromptActive ? "music-prompted" : "music-collapsed"}
              selected={customization.music}
              initialExpanded={musicPromptActive}
              onPreviewStart={() => {
                // Pause the profile song so the preview is the only sound.
                if (playbackState === "playing") {
                  togglePlayback();
                }
              }}
              onSelect={onSelectMusic}
            />
          </div>
          {showDeveloperCatalog ? (
            <div className="customization-developer-preview" role="status">
              <strong>Local developer catalog preview</strong>
              <span>Available choices update this page only. Locked and unreleased choices are temporary visual previews; they do not unlock cosmetics or award rewards.</span>
              {Object.keys(developerPreviewCustomization).length > 0 ? (
                <button type="button" className="text-button" onClick={onClearDeveloperPreview}>
                  Clear temporary previews
                </button>
              ) : null}
            </div>
          ) : null}
          {showDeveloperCatalog ? (
            <div className="developer-badge-catalog" aria-label="Locked badge catalog">
              <h3>Locked badge catalog</h3>
              <div className="badge-grid">
                {lockedBadges.map((badge) => (
                  <div key={badge.slug} className="badge-tile badge-tile-locked">
                    <BadgeIcon icon={badge.icon} category={badge.category} />
                    <strong>{badge.label}</strong>
                    <small className="developer-badge-description">{badge.description}</small>
                    <small>Locked</small>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <p className="customization-demo-note">Earned cosmetics use the current demo profile’s eligibility. Changes reset when the page is refreshed.</p>
        </div>
        <div className="profile-customization-dialog-actions">
          <button className="profile-action light-action customization-save" type="button" onClick={releaseDialog}>
            Save
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
