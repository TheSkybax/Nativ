"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import type { NameColor } from "@/lib/personalization";

type ProfileAppearanceContextValue = {
  nameColor: NameColor;
  setNameColor: (nameColor: NameColor) => void;
  // The owner's edited display name, shared with the app header so a profile
  // edit is reflected there too. NULL means "use the viewer's name".
  displayName: string | null;
  setDisplayName: (displayName: string) => void;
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
  const [displayNameState, setDisplayNameState] = useState<OwnedValue<string | null>>({
    ownerId: null,
    value: null
  });

  // Appearance edits belong to the account that made them. Deriving the value
  // from the current account keeps a previous session's name and color from
  // leaking into the next one or into the signed-out header.
  const nameColor = nameColorState.ownerId === ownerId ? nameColorState.value : "nativ";
  const displayName = displayNameState.ownerId === ownerId ? displayNameState.value : null;

  const setNameColor = useCallback((value: NameColor) => {
    setNameColorState({ ownerId, value });
  }, [ownerId]);

  const setDisplayName = useCallback((value: string) => {
    setDisplayNameState({ ownerId, value });
  }, [ownerId]);

  const contextValue = useMemo(
    () => ({ nameColor, setNameColor, displayName, setDisplayName }),
    [displayName, nameColor, setDisplayName, setNameColor]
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
