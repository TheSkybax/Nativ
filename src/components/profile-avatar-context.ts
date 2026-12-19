"use client";

import { createContext, useContext } from "react";

export const ProfileAvatarContext = createContext<
  ((accountId: string) => string | null) | null
>(null);

export function useProfileAvatarImage(accountId?: string) {
  const getAvatarImage = useContext(ProfileAvatarContext);
  return accountId && getAvatarImage ? getAvatarImage(accountId) : null;
}
