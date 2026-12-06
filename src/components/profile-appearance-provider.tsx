"use client";

import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { NameColor } from "@/lib/personalization";

type ProfileAppearanceContextValue = {
  nameColor: NameColor;
  setNameColor: (nameColor: NameColor) => void;
  // The owner's edited display name, shared with the app header so a profile
  // edit is reflected there too. NULL means "use the viewer's name".
  displayName: string | null;
  setDisplayName: (displayName: string) => void;
};

const ProfileAppearanceContext = createContext<ProfileAppearanceContextValue | null>(null);

export function ProfileAppearanceProvider({ children }: { children: ReactNode }) {
  const [nameColor, setNameColor] = useState<NameColor>("nativ");
  const [displayName, setDisplayName] = useState<string | null>(null);

  return (
    <ProfileAppearanceContext.Provider value={{ nameColor, setNameColor, displayName, setDisplayName }}>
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
