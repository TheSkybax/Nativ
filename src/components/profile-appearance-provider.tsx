"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import {
  buildDefaultAccountNameSettings,
  getPublicDisplayName,
  normalizeAccountNameSettings,
  readAccountNameSettings,
  resolveAccountNameSettings,
  writeAccountNameSettings,
  type AccountNameSettings
} from "@/lib/account-settings";
import {
  getProfileCardsPattern,
  getProfilePanelPattern,
  getProfilePatternLayer,
  getSiteCardsSurface,
  getSitePanelSurface,
  type BackgroundName,
  type NameColor,
  type ProfileCustomization
} from "@/lib/personalization";
import {
  getSeededHeaderTheme,
  getSeededProfileCustomization
} from "@/lib/profile-customization-seed";
import { ProfileAvatarContext } from "./profile-avatar-context";
import {
  PROFILE_AVATAR_STORAGE_KEY,
  parseProfileAvatarMap,
  readProfileAvatarMap,
  writeProfileAvatarImage,
  type ProfileAvatarMap
} from "@/lib/profile-avatar";

type ProfileSiteCosmetics = Pick<
  ProfileCustomization,
  "background" | "profilePanelColor" | "profileCardsColor" |
  "profilePanelPattern" | "profileCardsPattern"
>;

type ProfileAppearanceContextValue = {
  nameColor: NameColor;
  setNameColor: (nameColor: NameColor) => void;
  // The signed-in account's colors that apply to panels, cards, and comments
  // across the whole site.
  updateSiteCosmetics: (patch: Partial<ProfileSiteCosmetics>) => void;
  getHeaderThemeForUser: (userId: string) => BackgroundName;
  // The public name shown in the header and used for the viewer's activity.
  displayName: string | null;
  // The uploaded square picture saved for this account in this browser.
  avatarImage: string | null;
  // Resolves any account's saved picture, so visitors see the same profile picture.
  getAvatarImage: (accountId: string) => string | null;
  // The verified-person, creator, or member name settings for this account.
  accountNameSettings: AccountNameSettings | null;
  saveAccountNameSettings: (settings: AccountNameSettings) => void;
  saveProfileAvatar: (image: string | null) => boolean;
};

type OwnedValue<T> = {
  ownerId: string | null;
  value: T;
};

const ProfileAppearanceContext = createContext<ProfileAppearanceContextValue | null>(null);

const defaultSiteCosmetics: ProfileSiteCosmetics = (() => {
  const seed = getSeededProfileCustomization(null);
  return {
    background: seed.background,
    profilePanelColor: seed.profilePanelColor,
    profileCardsColor: seed.profileCardsColor,
    profilePanelPattern: seed.profilePanelPattern,
    profileCardsPattern: seed.profileCardsPattern
  };
})();

export function ProfileAppearanceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;
  const [nameColorState, setNameColorState] = useState<OwnedValue<NameColor>>({
    ownerId: null,
    value: "nativ"
  });
  const [storedSettingsState, setStoredSettingsState] = useState<OwnedValue<AccountNameSettings | null>>({
    ownerId: null,
    value: null
  });
  const [siteCosmeticsState, setSiteCosmeticsState] = useState<OwnedValue<ProfileSiteCosmetics>>({
    ownerId: null,
    value: defaultSiteCosmetics
  });
  const [avatarMap, setAvatarMap] = useState<ProfileAvatarMap>({});

  // Saved pictures are keyed by account, so they apply to profiles and posts
  // seen by every local account. Another tab can change them at any time.
  useEffect(() => {
    setAvatarMap(readProfileAvatarMap());

    function handleStorage(event: StorageEvent) {
      if (event.key !== PROFILE_AVATAR_STORAGE_KEY && event.key !== null) {
        return;
      }
      setAvatarMap(
        event.key === null ? {} : parseProfileAvatarMap(event.newValue)
      );
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Account name choices are stored per account in this browser. Reload the
  // saved choice whenever the signed-in account changes.
  useEffect(() => {
    if (!user) {
      setStoredSettingsState({ ownerId: null, value: null });
      return;
    }

    setStoredSettingsState({
      ownerId: user.id,
      value: readAccountNameSettings(user.id, user)
    });
  }, [user]);

  // Appearance edits belong to the account that made them. Deriving the value
  // from the current account keeps a previous session's name and color from
  // leaking into the next one or into the signed-out header.
  const nameColor = nameColorState.ownerId === ownerId ? nameColorState.value : "nativ";
  const seededSiteCosmetics = useMemo<ProfileSiteCosmetics>(() => {
    const seed = getSeededProfileCustomization(ownerId);
    return {
      background: seed.background,
      profilePanelColor: seed.profilePanelColor,
      profileCardsColor: seed.profileCardsColor,
      profilePanelPattern: seed.profilePanelPattern,
      profileCardsPattern: seed.profileCardsPattern
    };
  }, [ownerId]);
  const siteCosmetics =
    siteCosmeticsState.ownerId === ownerId
      ? siteCosmeticsState.value
      : seededSiteCosmetics;
  const savedSettings =
    storedSettingsState.ownerId === ownerId ? storedSettingsState.value : null;
  const avatarImage = ownerId ? avatarMap[ownerId] ?? null : null;
  const defaultSettings = useMemo(
    () => (user ? buildDefaultAccountNameSettings(user) : null),
    [user]
  );
  const accountNameSettings = savedSettings ?? defaultSettings;
  const displayName =
    user && accountNameSettings
      ? getPublicDisplayName(user, accountNameSettings)
      : null;

  const setNameColor = useCallback((value: NameColor) => {
    setNameColorState({ ownerId, value });
  }, [ownerId]);

  const updateSiteCosmetics = useCallback((patch: Partial<ProfileSiteCosmetics>) => {
    if (!ownerId) {
      return;
    }
    setSiteCosmeticsState((current) => ({
      ownerId,
      value: {
        ...(current.ownerId === ownerId ? current.value : seededSiteCosmetics),
        ...patch
      }
    }));
  }, [ownerId, seededSiteCosmetics]);

  const getHeaderThemeForUser = useCallback((userId: string) => {
    if (ownerId && userId === ownerId) {
      return siteCosmetics.background;
    }
    return getSeededHeaderTheme(userId);
  }, [ownerId, siteCosmetics.background]);

  // The chosen panel color themes main panels, ad spaces, and form fields.
  // The chosen card and div color themes posts, cards, and sidebar boxes.
  // Default colors leave the theme's own surfaces in place.
  useEffect(() => {
    const root = document.documentElement;
    const panelBase = getSitePanelSurface(siteCosmetics.profilePanelColor);
    const cardsBase = getSiteCardsSurface(siteCosmetics.profileCardsColor);
    const panelPattern = getProfilePatternLayer(
      siteCosmetics.profilePanelPattern ? getProfilePanelPattern(siteCosmetics.profilePanelColor) : undefined
    );
    const cardsPattern = getProfilePatternLayer(
      siteCosmetics.profileCardsPattern ? getProfileCardsPattern(siteCosmetics.profileCardsColor) : undefined
    );

    // Keep the surface tokens as plain colors. Pattern layers live in their own
    // properties so borders and shadows that use the color tokens stay valid.
    if (panelBase) {
      root.style.setProperty("--surface-primary", panelBase);
      root.style.setProperty("--surface-primary-pattern", panelPattern);
      root.dataset.sitePanelColor = siteCosmetics.profilePanelColor;
    } else {
      root.style.removeProperty("--surface-primary");
      root.style.removeProperty("--surface-primary-pattern");
      delete root.dataset.sitePanelColor;
    }
    if (cardsBase) {
      root.style.setProperty("--surface-secondary", cardsBase);
      root.style.setProperty("--surface-secondary-pattern", cardsPattern);
      root.dataset.siteCardsColor = siteCosmetics.profileCardsColor;
    } else {
      root.style.removeProperty("--surface-secondary");
      root.style.removeProperty("--surface-secondary-pattern");
      delete root.dataset.siteCardsColor;
    }

    return () => {
      root.style.removeProperty("--surface-primary");
      root.style.removeProperty("--surface-secondary");
      root.style.removeProperty("--surface-primary-pattern");
      root.style.removeProperty("--surface-secondary-pattern");
      delete root.dataset.sitePanelColor;
      delete root.dataset.siteCardsColor;
    };
  }, [
    siteCosmetics.profilePanelColor,
    siteCosmetics.profileCardsColor,
    siteCosmetics.profilePanelPattern,
    siteCosmetics.profileCardsPattern
  ]);

  const saveAccountNameSettings = useCallback((settings: AccountNameSettings) => {
    if (!ownerId || !user) {
      return;
    }

    const normalized = normalizeAccountNameSettings(
      resolveAccountNameSettings(user, settings)
    );
    writeAccountNameSettings(ownerId, normalized);
    setStoredSettingsState({ ownerId, value: normalized });
  }, [ownerId, user]);

  const saveProfileAvatar = useCallback((image: string | null) => {
    if (!ownerId) {
      return false;
    }

    if (!writeProfileAvatarImage(ownerId, image)) {
      return false;
    }

    setAvatarMap((current) => {
      if (image === null) {
        if (!(ownerId in current)) {
          return current;
        }
        const next = { ...current };
        delete next[ownerId];
        return next;
      }
      return current[ownerId] === image
        ? current
        : { ...current, [ownerId]: image };
    });
    return true;
  }, [ownerId]);

  const getAvatarImage = useCallback(
    (accountId: string) => avatarMap[accountId] ?? null,
    [avatarMap]
  );

  const contextValue = useMemo(
    () => ({
      nameColor,
      setNameColor,
      updateSiteCosmetics,
      getHeaderThemeForUser,
      displayName,
      avatarImage,
      getAvatarImage,
      accountNameSettings,
      saveAccountNameSettings,
      saveProfileAvatar
    }),
    [
      accountNameSettings,
      avatarImage,
      displayName,
      getAvatarImage,
      getHeaderThemeForUser,
      nameColor,
      saveAccountNameSettings,
      saveProfileAvatar,
      setNameColor,
      updateSiteCosmetics
    ]
  );

  return (
    <ProfileAppearanceContext.Provider value={contextValue}>
      <ProfileAvatarContext.Provider value={getAvatarImage}>
        {children}
      </ProfileAvatarContext.Provider>
    </ProfileAppearanceContext.Provider>
  );
}

export function useProfileAppearance() {
  const context = useContext(ProfileAppearanceContext);
  if (!context) {
    throw new Error("useProfileAppearance must be used within ProfileAppearanceProvider");
  }
  return context;
}
