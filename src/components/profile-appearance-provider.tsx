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
import type { NameColor } from "@/lib/personalization";
import {
  readProfileAvatarImage,
  writeProfileAvatarImage
} from "@/lib/profile-avatar";

type ProfileAppearanceContextValue = {
  nameColor: NameColor;
  setNameColor: (nameColor: NameColor) => void;
  // The public name shown in the header and used for the viewer's activity.
  displayName: string | null;
  // The uploaded square picture saved for this account in this browser.
  avatarImage: string | null;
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
  const [avatarState, setAvatarState] = useState<OwnedValue<string | null>>({
    ownerId: null,
    value: null
  });

  // Account name choices are stored per account in this browser. Reload the
  // saved choice whenever the signed-in account changes.
  useEffect(() => {
    if (!user) {
      setStoredSettingsState({ ownerId: null, value: null });
      setAvatarState({ ownerId: null, value: null });
      return;
    }

    setStoredSettingsState({
      ownerId: user.id,
      value: readAccountNameSettings(user.id, user)
    });
    setAvatarState({
      ownerId: user.id,
      value: readProfileAvatarImage(user.id)
    });
  }, [user]);

  // Appearance edits belong to the account that made them. Deriving the value
  // from the current account keeps a previous session's name and color from
  // leaking into the next one or into the signed-out header.
  const nameColor = nameColorState.ownerId === ownerId ? nameColorState.value : "nativ";
  const savedSettings =
    storedSettingsState.ownerId === ownerId ? storedSettingsState.value : null;
  const avatarImage = avatarState.ownerId === ownerId ? avatarState.value : null;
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

    setAvatarState({ ownerId, value: image });
    return true;
  }, [ownerId]);

  const contextValue = useMemo(
    () => ({
      nameColor,
      setNameColor,
      displayName,
      avatarImage,
      accountNameSettings,
      saveAccountNameSettings,
      saveProfileAvatar
    }),
    [
      accountNameSettings,
      avatarImage,
      displayName,
      nameColor,
      saveAccountNameSettings,
      saveProfileAvatar,
      setNameColor
    ]
  );

  return (
    <ProfileAppearanceContext.Provider value={contextValue}>
      {children}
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
