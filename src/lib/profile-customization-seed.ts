import {
  buildProfileCustomization,
  type BackgroundName,
  type ProfileCustomization
} from "./personalization";

/** The profile colors seeded for a demo account or a new account. */
export type ProfileCosmeticSelection = Pick<
  ProfileCustomization,
  "nameColor" | "profilePanelColor" | "profileCardsColor" | "theme" | "background" |
  "backgroundPattern" | "profilePanelPattern" | "profileCardsPattern"
>;

/**
 * Seeded profile colors for demo accounts. Profile pages, the site-wide
 * surface colors, and comment tints all read the same seed, so a demo
 * account looks the same everywhere.
 */
const seededProfileCosmetics: Record<string, Partial<ProfileCosmeticSelection>> = {
  "user-2": { theme: "sunset", background: "sunset", nameColor: "nativ" },
  "user-3": { theme: "forest", background: "aurora", nameColor: "sage" },
  "user-4": { theme: "forest", background: "gradient-green", nameColor: "sage" },
  "user-5": {
    theme: "lilac",
    background: "gradient-blue",
    nameColor: "nativ",
    // Founding Member badge unlocks Founding Midnight.
    profilePanelColor: "midnight"
  },
  "user-6": { theme: "midnight", background: "gradient-purple", nameColor: "nativ" }
};

export function getSeededProfileCustomization(userId?: string | null): ProfileCosmeticSelection {
  const customization = buildProfileCustomization(seededProfileCosmetics[userId ?? ""] ?? {});
  return {
    nameColor: customization.nameColor,
    profilePanelColor: customization.profilePanelColor,
    profileCardsColor: customization.profileCardsColor,
    theme: customization.theme,
    background: customization.background,
    backgroundPattern: customization.backgroundPattern,
    profilePanelPattern: customization.profilePanelPattern,
    profileCardsPattern: customization.profileCardsPattern
  };
}

/** The header color that gives a user's comments their muted background. */
export function getSeededHeaderTheme(userId?: string | null): BackgroundName {
  return getSeededProfileCustomization(userId).background;
}
