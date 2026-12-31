import type { ProfileMusicSelection } from "./profile-music";

export type ThemeName = "forest" | "aurora" | "midnight" | "sunset" | "lilac";
/** Rare header colors that need the largest milestones. */
export const legendaryHeaderColors = [
  "solar-flare",
  "deep-cosmos",
  "velvet-dusk",
  "emerald-crown",
  "prism-sky",
  "sovereign-amethyst"
] as const;
export type LegendaryHeaderColor = (typeof legendaryHeaderColors)[number];

/** Rare main-panel finishes that need the largest milestones. */
export const legendaryPanelColors = ["solar", "velvet", "emerald"] as const;
export type LegendaryPanelColor = (typeof legendaryPanelColors)[number];

/** Rare card and div finishes that need the largest milestones. */
export const legendaryCardsColors = ["cosmic", "prism", "sovereign"] as const;
export type LegendaryCardsColor = (typeof legendaryCardsColors)[number];

export type BackgroundName =
  | "forest"
  | "sunset"
  | "aurora"
  | "lavender"
  | "founder"
  | `gradient-${BasicColorFamily}`
  | LegendaryHeaderColor
  | "gradient-event-preview";
export type NameColor =
  | "nativ"
  | "gold"
  | "sage"
  | "silver"
  | "decade-silver"
  | "coral"
  | "solar-coral"
  | "violet"
  | "luminary-violet"
  | "jade"
  | "cornerstone-jade"
  | "azure"
  | "luminary-azure";
export type ProfilePanelColor =
  | "default"
  | `${BasicColorFamily}-${PanelColorTreatment}`
  | "midnight"
  | LegendaryPanelColor
  | "promotion-preview";
export type ProfileCardsColor =
  | "default"
  | `${BasicColorFamily}-${PanelColorTreatment}`
  | "plum"
  | LegendaryCardsColor
  | "promotion-preview";

export const basicColorFamilies = ["red", "orange", "yellow", "green", "blue", "purple"] as const;
export type BasicColorFamily = (typeof basicColorFamilies)[number];
export type PanelColorTreatment = "tint" | "solid";

/** Optional decorative patterns for the rare legendary background colors. */
export type ProfileBackgroundPattern =
  | "solar"
  | "cosmos"
  | "velvet"
  | "emerald"
  | "prism"
  | "amethyst";

export const profileBackgroundPatternLabels: Record<ProfileBackgroundPattern, string> = {
  solar: "Solar rays",
  cosmos: "Stars and space",
  velvet: "Velvet folds",
  emerald: "Emerald facets",
  prism: "Prism beams",
  amethyst: "Amethyst crystals"
};

export type ProfileCustomization = {
  nameColor: NameColor;
  profilePanelColor: ProfilePanelColor;
  profileCardsColor: ProfileCardsColor;
  theme: ThemeName;
  background: BackgroundName;
  backgroundPattern: boolean;
  profilePanelPattern: boolean;
  profileCardsPattern: boolean;
  music: ProfileMusicSelection | null;
  style: {
    label: string;
    gradient: string;
  };
};

/** One customizable profile area. Each area opens a focused customization popup. */
export type ProfileCustomizationSection = "name" | "header" | "panel" | "cards" | "music";

/** Title and short note for each focused customization popup. */
export const profileCustomizationSectionDetails: Record<
  ProfileCustomizationSection,
  { label: string; note: string }
> = {
  name: {
    label: "Profile name",
    note: "Name colors apply to your profile name and across Nativ. Top-rank colors have a soft shine."
  },
  header: {
    label: "Header color, buttons, and comments",
    note: "Header colors theme your profile banner and tint your comments."
  },
  panel: {
    label: "Main panels",
    note: "Main panel colors theme main panels, ad spaces, and input boxes across Nativ."
  },
  cards: {
    label: "Cards and divs",
    note: "Card and div colors theme posts, cards, and sidebar boxes across Nativ."
  },
  music: {
    label: "Profile music",
    note: "Search Audius for a commercial-safe track, or choose no music."
  }
};

export type BadgeCategory =
  | "membership"
  | "posting"
  | "conversation"
  | "community"
  | "prompt"
  | "founder"
  | "subscription";

export type BadgeIconName =
  | "sprout"
  | "calendar-one"
  | "calendar-five"
  | "calendar-ten"
  | "paper-pencil"
  | "post-stack-100"
  | "post-stack-1k"
  | "post-stack-10k"
  | "post-stack-50k"
  | "speech-first"
  | "speech-active"
  | "speech-regular"
  | "speech-legend"
  | "community-member"
  | "community-regular"
  | "community-contributor"
  | "community-pillar"
  | "community-cornerstone"
  | "speech-luminary"
  | "camera-first"
  | "camera-regular"
  | "camera-veteran"
  | "camera-legend"
  | "camera-luminary"
  | "founder-shield"
  | "founding-group"
  | "supporter-hand"
  | "ad-free"
  | "support-month"
  | "support-year"
  | "support-three-year";

export type BadgeDefinition = {
  slug: string;
  label: string;
  /** Short meaning shown when a person opens an earned badge. */
  description: string;
  /** The exact rule that unlocks the badge. */
  requirement: string;
  category: BadgeCategory;
  icon: BadgeIconName;
};

export type BadgeEligibilityRule = {
  basis:
    | "join-date"
    | "post-count"
    | "comment-count"
    | "community-discussion-count"
    | "prompt-response-count"
    | "manual-assignment"
    | "member-rank"
    | "subscription-rank"
    | "active-subscription"
    | "subscription-duration";
  threshold?: number;
  cutoff?: string;
  demoOnly?: boolean;
  note?: string;
};

export const EARLY_MEMBER_CUTOFF_DATE = "2026-01-01T00:00:00Z";
export const FOUNDING_MEMBER_RANK_CUTOFF = 1000;
export const EARLY_SUPPORTER_SUBSCRIBER_RANK_CUTOFF = 100;
export const supportingSubscriptionDays = {
  oneMonth: 30,
  oneYear: 365,
  threeYears: 1095
} as const;

export const postBadgeMilestones = {
  first: 1,
  hundred: 100,
  thousand: 1000,
  tenThousand: 10000,
  fiftyThousand: 50000
} as const;

export const accountAgeMilestoneYears = {
  one: 1,
  five: 5,
  ten: 10
} as const;

export const demoBadgeThresholds = {
  activeConversationalistComments: 50,
  conversationRegularComments: 250,
  conversationLegendComments: 1000,
  conversationLuminaryComments: 10000,
  communityRegularDiscussions: 25,
  communityContributorDiscussions: 100,
  communityPillarDiscussions: 500,
  communityCornerstoneDiscussions: 1000,
  promptRegularResponses: 7,
  promptVeteranResponses: 30,
  promptLegendResponses: 100,
  promptLuminaryResponses: 365
} as const;

const earlyMemberCutoffLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC"
}).format(new Date(EARLY_MEMBER_CUTOFF_DATE));

function formatRuleCount(value: number) {
  return value.toLocaleString("en-US");
}

function fullYearRule(years: number) {
  return `Have an account for ${years} full year${years === 1 ? "" : "s"}`;
}

export const themeCatalog: Record<ThemeName, { label: string; gradient: string }> = {
  forest: {
    label: "Harbor",
    gradient: "linear-gradient(135deg, var(--brand-midnight) 0%, var(--brand-teal-deep) 100%)"
  },
  aurora: {
    label: "Tidal",
    gradient: "linear-gradient(135deg, var(--brand-navy) 0%, var(--brand-teal) 100%)"
  },
  midnight: {
    label: "Midnight",
    gradient: "linear-gradient(135deg, var(--brand-midnight) 0%, var(--brand-navy) 100%)"
  },
  sunset: {
    label: "Harbor Light",
    gradient: "linear-gradient(135deg, var(--brand-navy) 0%, var(--brand-teal-soft) 100%)"
  },
  lilac: {
    label: "Blue Hour",
    gradient: "linear-gradient(135deg, var(--brand-midnight) 0%, var(--brand-slate-light) 100%)"
  }
};

export const badgeCatalog = [
  { slug: "early-member", label: "Early Member", description: "Joined Nativ before the early-member cutoff.", requirement: `Join before ${earlyMemberCutoffLabel}`, category: "membership", icon: "sprout" },
  { slug: "one-year", label: "One Year", description: "One full year on Nativ.", requirement: fullYearRule(accountAgeMilestoneYears.one), category: "membership", icon: "calendar-one" },
  { slug: "five-years", label: "Five Years", description: "Five full years on Nativ.", requirement: fullYearRule(accountAgeMilestoneYears.five), category: "membership", icon: "calendar-five" },
  { slug: "ten-years", label: "Ten Years", description: "Ten full years on Nativ.", requirement: fullYearRule(accountAgeMilestoneYears.ten), category: "membership", icon: "calendar-ten" },
  { slug: "first-post", label: "First Post", description: "Shared an original post for the first time.", requirement: `Publish ${postBadgeMilestones.first} original post`, category: "posting", icon: "paper-pencil" },
  { slug: "posts-100", label: "Posting Regular", description: "A regular voice in original posts.", requirement: `Publish ${formatRuleCount(postBadgeMilestones.hundred)} original posts`, category: "posting", icon: "post-stack-100" },
  { slug: "posts-1000", label: "Posting Veteran", description: "A veteran voice in original posts.", requirement: `Publish ${formatRuleCount(postBadgeMilestones.thousand)} original posts`, category: "posting", icon: "post-stack-1k" },
  { slug: "posts-10000", label: "Posting Legend", description: "A legendary voice in original posts.", requirement: `Publish ${formatRuleCount(postBadgeMilestones.tenThousand)} original posts`, category: "posting", icon: "post-stack-10k" },
  { slug: "posts-50000", label: "Posting Luminary", description: "A shining voice in original posts.", requirement: `Publish ${formatRuleCount(postBadgeMilestones.fiftyThousand)} original posts`, category: "posting", icon: "post-stack-50k" },
  { slug: "first-conversation", label: "First Conversation", description: "Joined a conversation by posting a comment.", requirement: "Post 1 comment", category: "conversation", icon: "speech-first" },
  { slug: "active-conversationalist", label: "Active Conversationalist", description: "An active voice in conversations.", requirement: `Post ${demoBadgeThresholds.activeConversationalistComments} comments`, category: "conversation", icon: "speech-active" },
  { slug: "conversation-regular", label: "Conversation Regular", description: "A steady voice in conversations.", requirement: `Post ${demoBadgeThresholds.conversationRegularComments} comments`, category: "conversation", icon: "speech-regular" },
  { slug: "conversation-legend", label: "Conversation Legend", description: "A legendary voice in conversations.", requirement: `Post ${formatRuleCount(demoBadgeThresholds.conversationLegendComments)} comments`, category: "conversation", icon: "speech-legend" },
  { slug: "conversation-luminary", label: "Conversation Luminary", description: "A shining voice in conversations.", requirement: `Post ${formatRuleCount(demoBadgeThresholds.conversationLuminaryComments)} comments`, category: "conversation", icon: "speech-luminary" },
  { slug: "community-member", label: "Community Member", description: "Took part in a community discussion.", requirement: "Post in a community for the first time", category: "community", icon: "community-member" },
  { slug: "community-regular", label: "Community Regular", description: "A regular voice in community discussions.", requirement: `Post in communities ${demoBadgeThresholds.communityRegularDiscussions} times`, category: "community", icon: "community-regular" },
  { slug: "community-contributor", label: "Community Contributor", description: "A sustained contributor to community discussions.", requirement: `Post in communities ${demoBadgeThresholds.communityContributorDiscussions} times`, category: "community", icon: "community-contributor" },
  { slug: "community-pillar", label: "Community Pillar", description: "A pillar of community discussions.", requirement: `Post in communities ${formatRuleCount(demoBadgeThresholds.communityPillarDiscussions)} times`, category: "community", icon: "community-pillar" },
  { slug: "community-cornerstone", label: "Community Cornerstone", description: "A cornerstone of community discussions.", requirement: `Post in communities ${formatRuleCount(demoBadgeThresholds.communityCornerstoneDiscussions)} times`, category: "community", icon: "community-cornerstone" },
  { slug: "first-prompt", label: "First Daily Picture", description: "Shared a Daily Picture for the first time.", requirement: "Share 1 Daily Picture", category: "prompt", icon: "camera-first" },
  { slug: "prompt-regular", label: "Daily Picture Regular", description: "A regular Daily Picture poster.", requirement: `Share ${demoBadgeThresholds.promptRegularResponses} Daily Pictures`, category: "prompt", icon: "camera-regular" },
  { slug: "prompt-veteran", label: "Daily Picture Veteran", description: "A long-time Daily Picture poster.", requirement: `Share ${demoBadgeThresholds.promptVeteranResponses} Daily Pictures`, category: "prompt", icon: "camera-veteran" },
  { slug: "prompt-legend", label: "Daily Picture Legend", description: "A legendary Daily Picture poster.", requirement: `Share ${formatRuleCount(demoBadgeThresholds.promptLegendResponses)} Daily Pictures`, category: "prompt", icon: "camera-legend" },
  { slug: "prompt-luminary", label: "Daily Picture Luminary", description: "A shining Daily Picture poster.", requirement: `Share ${formatRuleCount(demoBadgeThresholds.promptLuminaryResponses)} Daily Pictures`, category: "prompt", icon: "camera-luminary" },
  { slug: "founder", label: "Founder", description: "A founder of Nativ.", requirement: "Chosen by Nativ as a founder", category: "founder", icon: "founder-shield" },
  { slug: "founding-member", label: "Founding Member", description: "One of the first 1,000 Nativ members.", requirement: `Join as one of the first ${formatRuleCount(FOUNDING_MEMBER_RANK_CUTOFF)} members`, category: "founder", icon: "founding-group" },
  { slug: "early-supporter", label: "Early Supporter", description: "One of the first 100 subscribers.", requirement: `Subscribe as one of the first ${formatRuleCount(EARLY_SUPPORTER_SUBSCRIBER_RANK_CUTOFF)} subscribers`, category: "founder", icon: "supporter-hand" },
  { slug: "ad-free-supporter", label: "Ad-Free Supporter", description: "Has an active ad-free subscription.", requirement: "Have an active ad-free subscription", category: "subscription", icon: "ad-free" },
  { slug: "one-month-supporting", label: "One Month Supporting", description: "Supported Nativ for one month.", requirement: `Keep a subscription for ${supportingSubscriptionDays.oneMonth} days`, category: "subscription", icon: "support-month" },
  { slug: "one-year-supporting", label: "One Year Supporting", description: "Supported Nativ for one year.", requirement: `Keep a subscription for ${supportingSubscriptionDays.oneYear} days`, category: "subscription", icon: "support-year" },
  { slug: "three-years-supporting", label: "Three Years Supporting", description: "Supported Nativ for three years.", requirement: `Keep a subscription for ${formatRuleCount(supportingSubscriptionDays.threeYears)} days`, category: "subscription", icon: "support-three-year" }
] as const satisfies readonly BadgeDefinition[];

export type BadgeSlug = (typeof badgeCatalog)[number]["slug"];
type CatalogBadge = (typeof badgeCatalog)[number];

export type ProfileCosmeticUnlock =
  | { method: "earned-badge"; badgeSlug: BadgeSlug }
  | { method: "event-eligibility"; eventId: string }
  | { method: "free-promotion"; grantId: string }
  | { method: "account-age"; days: number };

export type ProfileCosmeticStatus = "available" | "locked" | "unreleased";

export type ProfileCosmeticEligibility = {
  earnedBadgeSlugs: readonly BadgeSlug[];
  eligibleEventIds?: readonly string[];
  freePromotionGrantIds?: readonly string[];
  accountAgeDays?: number;
  /** Full anniversaries reached, used for 1-year color unlocks. */
  accountAgeYears?: number;
  /** Founder debug access: every released cosmetic option is available. */
  allCosmeticsUnlocked?: boolean;
};

export type ProfileColorOption<T extends string> = {
  value: T;
  label: string;
  swatch: string;
  treatment?: "default" | "tint" | "solid" | "gradient";
  /** Text effect for top-rank name colors. */
  effect?: "shine";
  /** Optional pattern for rare legendary background colors. */
  pattern?: ProfileBackgroundPattern;
  /** Earlier option that this option replaces once it unlocks. */
  replaces?: T;
  unlock?: ProfileCosmeticUnlock;
  unreleased?: boolean;
};

function earnedBadgeUnlock(badgeSlug: BadgeSlug): ProfileCosmeticUnlock {
  return { method: "earned-badge", badgeSlug };
}

export const profileNameColorOptions: readonly ProfileColorOption<NameColor>[] = [
  { value: "nativ", label: "Nativ", swatch: "var(--text-primary)", treatment: "default" },
  { value: "gold", label: "Founder Gold", swatch: "var(--profile-name-gold)", effect: "shine", unlock: earnedBadgeUnlock("founder") },
  { value: "sage", label: "One-Year Sage", swatch: "var(--profile-name-sage)", unlock: { method: "account-age", days: 365 } },
  { value: "silver", label: "Five-Year Silver", swatch: "var(--profile-name-silver)", unlock: earnedBadgeUnlock("five-years") },
  { value: "decade-silver", label: "Decade Silver", swatch: "var(--profile-name-silver)", effect: "shine", replaces: "silver", unlock: earnedBadgeUnlock("ten-years") },
  { value: "coral", label: "Ten-K Coral", swatch: "var(--profile-name-coral)", unlock: earnedBadgeUnlock("posts-10000") },
  { value: "solar-coral", label: "Solar Coral", swatch: "var(--profile-name-coral)", effect: "shine", replaces: "coral", unlock: earnedBadgeUnlock("posts-50000") },
  { value: "violet", label: "Legend Violet", swatch: "var(--profile-name-violet)", unlock: earnedBadgeUnlock("conversation-legend") },
  { value: "luminary-violet", label: "Luminary Violet", swatch: "var(--profile-name-violet)", effect: "shine", replaces: "violet", unlock: earnedBadgeUnlock("conversation-luminary") },
  { value: "jade", label: "Pillar Jade", swatch: "var(--profile-name-jade)", unlock: earnedBadgeUnlock("community-pillar") },
  { value: "cornerstone-jade", label: "Cornerstone Jade", swatch: "var(--profile-name-jade)", effect: "shine", replaces: "jade", unlock: earnedBadgeUnlock("community-cornerstone") },
  { value: "azure", label: "Legend Azure", swatch: "var(--profile-name-azure)", unlock: earnedBadgeUnlock("prompt-legend") },
  { value: "luminary-azure", label: "Luminary Azure", swatch: "var(--profile-name-azure)", effect: "shine", replaces: "azure", unlock: earnedBadgeUnlock("prompt-luminary") }
];

export const profileNameColorStyles: Record<NameColor, string> = {
  nativ: "var(--text-primary)",
  gold: "var(--profile-name-gold)",
  sage: "var(--profile-name-sage)",
  silver: "var(--profile-name-silver)",
  "decade-silver": "var(--profile-name-silver)",
  coral: "var(--profile-name-coral)",
  "solar-coral": "var(--profile-name-coral)",
  violet: "var(--profile-name-violet)",
  "luminary-violet": "var(--profile-name-violet)",
  jade: "var(--profile-name-jade)",
  "cornerstone-jade": "var(--profile-name-jade)",
  azure: "var(--profile-name-azure)",
  "luminary-azure": "var(--profile-name-azure)"
};

/** Short label for name color options with a shine. */
export const profileNameShineLabel = "Shine";

/** Extra CSS class for Founder Gold and top-rank name colors with a shine. */
export function getProfileNameColorClassName(nameColor: NameColor): string {
  const option = profileNameColorOptions.find((entry) => entry.value === nameColor);
  return option?.effect === "shine" ? `profile-name-shine profile-name-shine--${nameColor}` : "";
}

const headerGradientNames: Record<BasicColorFamily, string> = {
  red: "Crimson Current",
  orange: "Citrus Ember",
  yellow: "Golden Hour",
  green: "Verdant Tide",
  blue: "Azure Drift",
  purple: "Amethyst Haze"
};

const panelTintNames: Record<BasicColorFamily, string> = {
  red: "Crimson Mist",
  orange: "Citrus Glow",
  yellow: "Golden Veil",
  green: "Verdant Mist",
  blue: "Azure Mist",
  purple: "Amethyst Mist"
};

const panelSolidNames: Record<BasicColorFamily, string> = {
  red: "Crimson Velvet",
  orange: "Citrus Clay",
  yellow: "Golden Ochre",
  green: "Verdant Grove",
  blue: "Azure Slate",
  purple: "Amethyst Stone"
};

const headerGradientUnlockBadges: Record<BasicColorFamily, BadgeSlug> = {
  red: "conversation-regular",
  orange: "posts-1000",
  yellow: "five-years",
  green: "community-contributor",
  blue: "prompt-regular",
  purple: "one-year-supporting"
};

const legendaryHeaderNames: Record<LegendaryHeaderColor, string> = {
  "solar-flare": "Solar Flare",
  "deep-cosmos": "Deep Cosmos",
  "velvet-dusk": "Velvet Dusk",
  "emerald-crown": "Emerald Crown",
  "prism-sky": "Prism Sky",
  "sovereign-amethyst": "Sovereign Amethyst"
};

const legendaryHeaderUnlockBadges: Record<LegendaryHeaderColor, BadgeSlug> = {
  "solar-flare": "posts-50000",
  "deep-cosmos": "ten-years",
  "velvet-dusk": "conversation-legend",
  "emerald-crown": "community-pillar",
  "prism-sky": "prompt-legend",
  "sovereign-amethyst": "three-years-supporting"
};

const legendaryHeaderPatterns: Record<LegendaryHeaderColor, ProfileBackgroundPattern> = {
  "solar-flare": "solar",
  "deep-cosmos": "cosmos",
  "velvet-dusk": "velvet",
  "emerald-crown": "emerald",
  "prism-sky": "prism",
  "sovereign-amethyst": "amethyst"
};

export const profileHeaderBackgroundOptions: readonly ProfileColorOption<BackgroundName>[] = [
  // Starter headers are free for everyone. Every other header is locked.
  { value: "forest", label: "Nativ", swatch: "var(--profile-header-default-gradient)", treatment: "default" },
  { value: "sunset", label: "Sunset", swatch: "var(--profile-header-sunset-gradient)", treatment: "gradient" },
  { value: "lavender", label: "Lavender", swatch: "var(--profile-header-lavender-gradient)", treatment: "gradient" },
  { value: "aurora", label: "Aurora", swatch: "var(--profile-header-aurora-gradient)", treatment: "gradient", unlock: earnedBadgeUnlock("one-year") },
  ...basicColorFamilies.map((family) => ({
    value: `gradient-${family}` as const,
    label: `${headerGradientNames[family]} (${family[0].toUpperCase()}${family.slice(1)} Gradient)`,
    swatch: `var(--profile-header-${family}-gradient)`,
    treatment: "gradient" as const,
    unlock: earnedBadgeUnlock(headerGradientUnlockBadges[family])
  })),
  { value: "founder", label: "Founder Gold", swatch: "var(--profile-header-founder-gradient)", treatment: "gradient", unlock: earnedBadgeUnlock("founder") },
  ...legendaryHeaderColors.map((theme): ProfileColorOption<BackgroundName> => ({
    value: theme,
    label: legendaryHeaderNames[theme],
    swatch: `var(--profile-header-${theme}-gradient)`,
    treatment: "gradient",
    pattern: legendaryHeaderPatterns[theme],
    unlock: earnedBadgeUnlock(legendaryHeaderUnlockBadges[theme])
  })),
  { value: "gradient-event-preview", label: "Launch Event Gradient", swatch: "linear-gradient(135deg, #183f4c, #397365)", treatment: "gradient", unlock: { method: "event-eligibility", eventId: "nativ-launch" } }
];

const panelColorUnlockBadges: Partial<Record<`${BasicColorFamily}-${PanelColorTreatment}`, BadgeSlug>> = {
  "red-tint": "first-conversation",
  "red-solid": "active-conversationalist",
  "orange-tint": "first-post",
  "orange-solid": "posts-100",
  "yellow-tint": "one-year",
  "yellow-solid": "five-years",
  "green-tint": "community-member",
  "green-solid": "community-regular",
  "blue-solid": "first-prompt",
  "purple-tint": "ad-free-supporter",
  "purple-solid": "one-month-supporting"
};

const basicPanelColorOptions: readonly ProfileColorOption<`${BasicColorFamily}-${PanelColorTreatment}`>[] =
  basicColorFamilies.flatMap((family) =>
    (["tint", "solid"] as const).map((treatment): ProfileColorOption<`${BasicColorFamily}-${PanelColorTreatment}`> => {
      const value = `${family}-${treatment}` as `${BasicColorFamily}-${PanelColorTreatment}`;
      const unlockBadge = panelColorUnlockBadges[value];
      const colorName = family[0].toUpperCase() + family.slice(1);
      return {
        value,
        label: treatment === "tint"
          ? `${panelTintNames[family]} (${colorName} Tint)`
          : `${panelSolidNames[family]} (${colorName} Solid)`,
        swatch: `var(--profile-panel-${family}-${treatment})`,
        treatment,
        unlock: unlockBadge ? earnedBadgeUnlock(unlockBadge) : undefined
      };
    })
  );

// Azure Mist (blue tint) is the one free panel color, so it comes first.
const orderedBasicPanelColorOptions = [
  ...basicPanelColorOptions.filter((option) => option.value === "blue-tint"),
  ...basicPanelColorOptions.filter((option) => option.value !== "blue-tint")
];

// Use the fixed default tokens here: --surface-primary and --surface-secondary
// follow the chosen profile colors, which would make the Nativ swatch show the
// current selection instead of the default color.
const defaultPanelColorOption: ProfileColorOption<"default"> = {
  value: "default",
  label: "Nativ",
  swatch: "var(--surface-primary-default)",
  treatment: "default"
};

const defaultCardsColorOption: ProfileColorOption<"default"> = {
  value: "default",
  label: "Nativ",
  swatch: "var(--surface-secondary-default)",
  treatment: "default"
};

export const profilePanelColorOptions: readonly ProfileColorOption<ProfilePanelColor>[] = [
  defaultPanelColorOption,
  ...orderedBasicPanelColorOptions,
  { value: "midnight", label: "Founding Midnight", swatch: "#365276", treatment: "solid", unlock: earnedBadgeUnlock("founding-member") },
  { value: "solar", label: "Solar Forge", swatch: "var(--profile-panel-solar)", treatment: "solid", pattern: "solar", unlock: earnedBadgeUnlock("posts-50000") },
  { value: "velvet", label: "Velvet Throne", swatch: "var(--profile-panel-velvet)", treatment: "solid", pattern: "velvet", unlock: earnedBadgeUnlock("conversation-legend") },
  { value: "emerald", label: "Emerald Keep", swatch: "var(--profile-panel-emerald)", treatment: "solid", pattern: "emerald", unlock: earnedBadgeUnlock("community-pillar") },
  { value: "promotion-preview", label: "Community Thank-You Tint", swatch: "var(--profile-panel-green-tint)", treatment: "tint", unlock: { method: "free-promotion", grantId: "community-thank-you" } }
];

export const profileCardsColorOptions: readonly ProfileColorOption<ProfileCardsColor>[] = [
  defaultCardsColorOption,
  ...orderedBasicPanelColorOptions,
  { value: "plum", label: "Supporter Plum", swatch: "#735e94", treatment: "solid", unlock: earnedBadgeUnlock("early-supporter") },
  { value: "cosmic", label: "Cosmic Glass", swatch: "var(--profile-panel-cosmic)", treatment: "solid", pattern: "cosmos", unlock: earnedBadgeUnlock("ten-years") },
  { value: "prism", label: "Prism Glass", swatch: "var(--profile-panel-prism)", treatment: "solid", pattern: "prism", unlock: earnedBadgeUnlock("prompt-legend") },
  { value: "sovereign", label: "Sovereign Plum", swatch: "var(--profile-panel-sovereign)", treatment: "solid", pattern: "amethyst", unlock: earnedBadgeUnlock("three-years-supporting") },
  { value: "promotion-preview", label: "Community Thank-You Tint", swatch: "var(--profile-panel-green-tint)", treatment: "tint", unlock: { method: "free-promotion", grantId: "community-thank-you" } }
];

export function getProfileHeaderPattern(background: BackgroundName): ProfileBackgroundPattern | undefined {
  return profileHeaderBackgroundOptions.find((option) => option.value === background)?.pattern;
}

export function getProfilePanelPattern(color: ProfilePanelColor): ProfileBackgroundPattern | undefined {
  return profilePanelColorOptions.find((option) => option.value === color)?.pattern;
}

export function getProfileCardsPattern(color: ProfileCardsColor): ProfileBackgroundPattern | undefined {
  return profileCardsColorOptions.find((option) => option.value === color)?.pattern;
}

/** Pattern layer for a rare color, or none when no pattern applies. */
export function getProfilePatternLayer(pattern: ProfileBackgroundPattern | undefined): string {
  return pattern ? `var(--profile-pattern-${pattern})` : "none";
}

/** Layers a rare color pattern over its base background when the pattern is on. */
export function getProfilePatternBackground(
  baseBackground: string,
  pattern: ProfileBackgroundPattern | undefined
): string {
  return pattern ? `${getProfilePatternLayer(pattern)}, ${baseBackground}` : baseBackground;
}

/** Color rewards unlocked by one badge, across every cosmetic catalog. */
export function getBadgeRewardLabels(badgeSlug: BadgeSlug): string[] {
  const rewards: string[] = [];
  const unlocksBadge = (option: ProfileColorOption<string>) =>
    option.unlock?.method === "earned-badge" && option.unlock.badgeSlug === badgeSlug;
  const shortLabel = (option: ProfileColorOption<string>) => option.label.replace(/\s*\([^)]*\)\s*$/, "");

  for (const option of profileNameColorOptions) {
    if (unlocksBadge(option)) {
      rewards.push(`${shortLabel(option)} name${option.effect === "shine" ? ` (${profileNameShineLabel.toLowerCase()})` : ""}`);
    }
  }
  for (const option of profileHeaderBackgroundOptions) {
    if (unlocksBadge(option)) {
      rewards.push(`${shortLabel(option)} header`);
    }
  }
  for (const option of profilePanelColorOptions) {
    if (unlocksBadge(option)) {
      rewards.push(`${shortLabel(option)} main panels`);
    }
  }
  for (const option of profileCardsColorOptions) {
    if (unlocksBadge(option)) {
      rewards.push(`${shortLabel(option)} cards and divs`);
    }
  }

  return [...new Set(rewards)];
}

/** Background for a chosen main panel color, shared by the profile and the whole site. */
export const profilePanelColorBackgrounds: Record<ProfilePanelColor, string> = {
  default: "var(--surface-primary-default)",
  "red-tint": "var(--profile-panel-red-tint)",
  "red-solid": "var(--profile-panel-red-solid)",
  "orange-tint": "var(--profile-panel-orange-tint)",
  "orange-solid": "var(--profile-panel-orange-solid)",
  "yellow-tint": "var(--profile-panel-yellow-tint)",
  "yellow-solid": "var(--profile-panel-yellow-solid)",
  "green-tint": "var(--profile-panel-green-tint)",
  "green-solid": "var(--profile-panel-green-solid)",
  "blue-tint": "var(--profile-panel-blue-tint)",
  "blue-solid": "var(--profile-panel-blue-solid)",
  "purple-tint": "var(--profile-panel-purple-tint)",
  "purple-solid": "var(--profile-panel-purple-solid)",
  midnight: "var(--profile-panel-midnight)",
  solar: "var(--profile-panel-solar)",
  velvet: "var(--profile-panel-velvet)",
  emerald: "var(--profile-panel-emerald)",
  "promotion-preview": "var(--profile-panel-green-tint)"
};

/** Background for a chosen card and div color, shared by the profile and the whole site. */
export const profileCardsColorBackgrounds: Record<ProfileCardsColor, string> = {
  default: "var(--surface-secondary-default)",
  "red-tint": "var(--profile-panel-red-tint)",
  "red-solid": "var(--profile-panel-red-solid)",
  "orange-tint": "var(--profile-panel-orange-tint)",
  "orange-solid": "var(--profile-panel-orange-solid)",
  "yellow-tint": "var(--profile-panel-yellow-tint)",
  "yellow-solid": "var(--profile-panel-yellow-solid)",
  "green-tint": "var(--profile-panel-green-tint)",
  "green-solid": "var(--profile-panel-green-solid)",
  "blue-tint": "var(--profile-panel-blue-tint)",
  "blue-solid": "var(--profile-panel-blue-solid)",
  "purple-tint": "var(--profile-panel-purple-tint)",
  "purple-solid": "var(--profile-panel-purple-solid)",
  plum: "var(--profile-panel-plum)",
  cosmic: "var(--profile-panel-cosmic)",
  prism: "var(--profile-panel-prism)",
  sovereign: "var(--profile-panel-sovereign)",
  "promotion-preview": "var(--profile-panel-green-tint)"
};

/** The site-wide panel surface for a chosen color, or null for the theme default. */
export function getSitePanelSurface(color: ProfilePanelColor): string | null {
  return color === "default" ? null : profilePanelColorBackgrounds[color];
}

/** The site-wide card and div surface for a chosen color, or null for the theme default. */
export function getSiteCardsSurface(color: ProfileCardsColor): string | null {
  return color === "default" ? null : profileCardsColorBackgrounds[color];
}

function hasRequiredAccountAge(
  eligibility: Pick<ProfileCosmeticEligibility, "accountAgeDays" | "accountAgeYears">,
  days: number
) {
  const requiredYears = days / 365;
  if (Number.isInteger(requiredYears) && typeof eligibility.accountAgeYears === "number") {
    return eligibility.accountAgeYears >= requiredYears;
  }
  return (eligibility.accountAgeDays ?? 0) >= days;
}

export function getProfileCosmeticStatus(
  option: ProfileColorOption<string>,
  eligibility: ProfileCosmeticEligibility
): ProfileCosmeticStatus {
  if (option.unreleased) {
    return "unreleased";
  }

  const unlock = option.unlock;
  const unlocked = eligibility.allCosmeticsUnlocked === true
    || !unlock
    || (unlock.method === "earned-badge" && eligibility.earnedBadgeSlugs.includes(unlock.badgeSlug))
    || (unlock.method === "event-eligibility" && eligibility.eligibleEventIds?.includes(unlock.eventId) === true)
    || (unlock.method === "free-promotion" && eligibility.freePromotionGrantIds?.includes(unlock.grantId) === true)
    || (unlock.method === "account-age" && hasRequiredAccountAge(eligibility, unlock.days));

  return unlocked ? "available" : "locked";
}

const cosmeticEventRuleFragments: Record<string, string> = {
  "nativ-launch": "during the Nativ launch event"
};

const cosmeticGrantRuleFragments: Record<string, string> = {
  "community-thank-you": "as a community thank-you"
};

export function getProfileCosmeticUnlockDescription(
  unlock: ProfileCosmeticUnlock | undefined,
  eligibility?: Pick<ProfileCosmeticEligibility, "accountAgeDays" | "accountAgeYears" | "allCosmeticsUnlocked">
): string {
  if (!unlock) {
    return "";
  }

  switch (unlock.method) {
    case "earned-badge": {
      const badge = getBadge(unlock.badgeSlug);
      return `Requires the ${badge.label} badge · ${badge.requirement}`;
    }
    case "account-age": {
      const requiredAge = unlock.days === 365 ? "1 year" : `${unlock.days} days`;
      if (!eligibility) {
        return `Unlocks at ${requiredAge} on Nativ`;
      }
      if (eligibility.allCosmeticsUnlocked || hasRequiredAccountAge(eligibility, unlock.days)) {
        return `Unlocked at ${requiredAge} on Nativ`;
      }
      const remaining = Math.max(1, unlock.days - (eligibility.accountAgeDays ?? 0));
      return `Unlocks at ${requiredAge} on Nativ · ${remaining} ${remaining === 1 ? "day" : "days"} to go`;
    }
    case "event-eligibility": {
      const eventRule = cosmeticEventRuleFragments[unlock.eventId];
      return eventRule ? `Unlocks ${eventRule}` : "Unlocks through a Nativ event";
    }
    case "free-promotion": {
      const grantRule = cosmeticGrantRuleFragments[unlock.grantId];
      return `Given by Nativ ${grantRule ?? "as a thank-you"}`;
    }
  }
}

/** Why a locked color cannot be earned live yet, when its badge rule is not tracked. */
export function getProfileCosmeticUnlockNote(
  option: ProfileColorOption<string>,
  eligibility: ProfileCosmeticEligibility
): string | null {
  if (!option.unlock || option.unlock.method !== "earned-badge") {
    return null;
  }
  if (getProfileCosmeticStatus(option, eligibility) !== "locked") {
    return null;
  }
  return getBadgeTrackingNote(option.unlock.badgeSlug, false);
}

/** Hover or focus text for a color: what unlocks it and whether it is available. */
export function getProfileCosmeticUnlockHint(
  option: ProfileColorOption<string>,
  eligibility: ProfileCosmeticEligibility
): string {
  const status = getProfileCosmeticStatus(option, eligibility);
  const unlock = option.unlock;

  if (!unlock) {
    return status === "unreleased" ? "Unreleased" : "Free for everyone";
  }

  const unlockDescription = getProfileCosmeticUnlockDescription(unlock, eligibility);
  const trackingNote = getProfileCosmeticUnlockNote(option, eligibility);
  const lockedDetail = `${unlockDescription}${trackingNote ? `. ${trackingNote}` : ""}`;

  if (status === "unreleased") {
    return `Unreleased · ${lockedDetail}`;
  }
  if (status === "locked") {
    return `Locked · ${lockedDetail}`;
  }

  switch (unlock.method) {
    case "earned-badge": {
      const badge = getBadge(unlock.badgeSlug);
      return `Unlocked by the ${badge.label} badge · ${badge.requirement}`;
    }
    case "account-age":
      return unlockDescription;
    case "event-eligibility": {
      const eventRule = cosmeticEventRuleFragments[unlock.eventId];
      return eventRule ? `Unlocked ${eventRule}` : "Unlocked through a Nativ event";
    }
    case "free-promotion":
      return unlockDescription;
  }
}

/**
 * Normal customization shows only options the viewer has unlocked or that are
 * free. Locked choices stay hidden. The founder debug account unlocks every
 * released option, and the developer preview can also show unreleased choices.
 */
export function getVisibleProfileCosmeticOptions<T extends string>(
  options: readonly ProfileColorOption<T>[],
  eligibility: ProfileCosmeticEligibility,
  includePreviewOptions = false
): readonly ProfileColorOption<T>[] {
  if (includePreviewOptions) {
    return options;
  }
  return options.filter(
    (option) =>
      !option.unreleased &&
      getProfileCosmeticStatus(option, eligibility) === "available"
  );
}

export function isDeveloperCosmeticsPreviewEnabled(
  nodeEnvironment: string | undefined,
  previewFlag: string | undefined
) {
  return nodeEnvironment === "development" && previewFlag === "1";
}

export function isProfileColorUnlocked(
  option: ProfileColorOption<string>,
  eligibility: ProfileCosmeticEligibility
) {
  return getProfileCosmeticStatus(option, eligibility) === "available";
}

/** Returns the top-rank replacement once the selected color has been upgraded. */
export function resolveProfileNameColor(
  nameColor: NameColor,
  eligibility: ProfileCosmeticEligibility
): NameColor {
  if (eligibility.allCosmeticsUnlocked) {
    // The founder debug account can use every color, including solid colors.
    return nameColor;
  }
  const upgrade = profileNameColorOptions.find(
    (option) =>
      option.replaces === nameColor &&
      getProfileCosmeticStatus(option, eligibility) === "available"
  );
  return upgrade?.value ?? nameColor;
}

/**
 * Name colors shown in customization. Locked choices stay hidden, and an
 * earned top-rank upgrade replaces the solid color below it. The founder debug
 * account sees every released color, and solid colors stay selectable.
 */
export function getVisibleProfileNameColorOptions(
  eligibility: ProfileCosmeticEligibility,
  includeDeveloperPreview = false
): readonly ProfileColorOption<NameColor>[] {
  const visibleOptions = getVisibleProfileCosmeticOptions(
    profileNameColorOptions,
    eligibility,
    includeDeveloperPreview
  );
  if (eligibility.allCosmeticsUnlocked) {
    return visibleOptions;
  }
  const replacedValues = new Set<NameColor>();
  for (const option of visibleOptions) {
    if (option.replaces && getProfileCosmeticStatus(option, eligibility) === "available") {
      replacedValues.add(option.replaces);
    }
  }
  return visibleOptions.filter((option) => !replacedValues.has(option.value));
}

export const badgeEligibility: Record<BadgeSlug, BadgeEligibilityRule> = {
  "early-member": { basis: "join-date", cutoff: EARLY_MEMBER_CUTOFF_DATE, note: "Boilerplate cutoff; replace with the actual launch cutoff." },
  "one-year": { basis: "join-date", threshold: 1 },
  "five-years": { basis: "join-date", threshold: 5 },
  "ten-years": { basis: "join-date", threshold: accountAgeMilestoneYears.ten },
  "first-post": { basis: "post-count", threshold: 1 },
  "posts-100": { basis: "post-count", threshold: 100 },
  "posts-1000": { basis: "post-count", threshold: 1000 },
  "posts-10000": { basis: "post-count", threshold: 10000 },
  "posts-50000": { basis: "post-count", threshold: postBadgeMilestones.fiftyThousand },
  "first-conversation": { basis: "comment-count", threshold: 1 },
  "active-conversationalist": { basis: "comment-count", threshold: demoBadgeThresholds.activeConversationalistComments, note: "Counts comments posted in this browser." },
  "conversation-regular": { basis: "comment-count", threshold: demoBadgeThresholds.conversationRegularComments, note: "Counts comments posted in this browser." },
  "conversation-legend": { basis: "comment-count", threshold: demoBadgeThresholds.conversationLegendComments, note: "Counts comments posted in this browser." },
  "conversation-luminary": { basis: "comment-count", threshold: demoBadgeThresholds.conversationLuminaryComments, note: "Counts comments posted in this browser." },
  "community-member": { basis: "community-discussion-count", threshold: 1 },
  "community-regular": { basis: "community-discussion-count", threshold: demoBadgeThresholds.communityRegularDiscussions, note: "Counts community posts made in this browser; seeded accounts use demo assignments." },
  "community-contributor": { basis: "community-discussion-count", threshold: demoBadgeThresholds.communityContributorDiscussions, note: "Counts community posts made in this browser; seeded accounts use demo assignments." },
  "community-pillar": { basis: "community-discussion-count", threshold: demoBadgeThresholds.communityPillarDiscussions, note: "Counts community posts made in this browser; seeded accounts use demo assignments." },
  "community-cornerstone": { basis: "community-discussion-count", threshold: demoBadgeThresholds.communityCornerstoneDiscussions, note: "Counts community posts made in this browser; seeded accounts use demo assignments." },
  "first-prompt": { basis: "prompt-response-count", threshold: 1 },
  "prompt-regular": { basis: "prompt-response-count", threshold: demoBadgeThresholds.promptRegularResponses, note: "Counts Daily Pictures shared while the app stays open." },
  "prompt-veteran": { basis: "prompt-response-count", threshold: demoBadgeThresholds.promptVeteranResponses, note: "Counts Daily Pictures shared while the app stays open." },
  "prompt-legend": { basis: "prompt-response-count", threshold: demoBadgeThresholds.promptLegendResponses, note: "Counts Daily Pictures shared while the app stays open." },
  "prompt-luminary": { basis: "prompt-response-count", threshold: demoBadgeThresholds.promptLuminaryResponses, note: "Counts Daily Pictures shared while the app stays open." },
  founder: { basis: "manual-assignment", demoOnly: true, note: "Founder accounts are intended to be assigned manually." },
  "founding-member": { basis: "member-rank", threshold: FOUNDING_MEMBER_RANK_CUTOFF, demoOnly: true, note: "The first-1,000 cutoff is a placeholder until launch membership ranks exist." },
  "early-supporter": { basis: "subscription-rank", threshold: EARLY_SUPPORTER_SUBSCRIBER_RANK_CUTOFF, demoOnly: true, note: "Subscriber order and billing history are not tracked." },
  "ad-free-supporter": { basis: "active-subscription", note: "Uses the ad-free plan stored in this browser." },
  "one-month-supporting": { basis: "subscription-duration", threshold: supportingSubscriptionDays.oneMonth, note: "Uses the plan start date stored in this browser; duration is in days." },
  "one-year-supporting": { basis: "subscription-duration", threshold: supportingSubscriptionDays.oneYear, note: "Uses the plan start date stored in this browser; duration is in days." },
  "three-years-supporting": { basis: "subscription-duration", threshold: supportingSubscriptionDays.threeYears, note: "Uses the plan start date stored in this browser; duration is in days." }
};

export function getThemeStyle(theme: ThemeName) {
  return themeCatalog[theme] ?? themeCatalog.forest;
}

export function buildProfileCustomization(input: Partial<ProfileCustomization> = {}): ProfileCustomization {
  const theme = input.theme ?? "aurora";
  const background = input.background ?? "forest";
  const nameColor = input.nameColor ?? "nativ";
  const profilePanelColor = input.profilePanelColor ?? "default";
  const profileCardsColor = input.profileCardsColor ?? "default";
  const backgroundPattern = input.backgroundPattern ?? false;
  const profilePanelPattern = input.profilePanelPattern ?? false;
  const profileCardsPattern = input.profileCardsPattern ?? false;
  const music = input.music ?? null;

  return {
    nameColor,
    profilePanelColor,
    profileCardsColor,
    theme,
    background,
    backgroundPattern,
    profilePanelPattern,
    profileCardsPattern,
    music,
    style: getThemeStyle(theme)
  };
}

export function getBadge(slug: BadgeSlug): CatalogBadge {
  const badge = badgeCatalog.find((item) => item.slug === slug);
  if (!badge) {
    throw new Error(`Unknown badge: ${slug}`);
  }

  return badge;
}

export function getEarlyMemberBadge(createdAt: string): CatalogBadge | null {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime()) || created.getTime() >= Date.parse(EARLY_MEMBER_CUTOFF_DATE)) {
    return null;
  }

  return getBadge("early-member");
}

function hasReachedAnniversary(createdAt: string, years: number, now: Date) {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) {
    return false;
  }

  const anniversary = new Date(created);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + years);
  return now.getTime() >= anniversary.getTime();
}

export function getAccountAgeBadges(createdAt: string, now = new Date()): CatalogBadge[] {
  const badges: CatalogBadge[] = [];

  if (hasReachedAnniversary(createdAt, accountAgeMilestoneYears.one, now)) {
    badges.push(getBadge("one-year"));
  }

  if (hasReachedAnniversary(createdAt, accountAgeMilestoneYears.five, now)) {
    badges.push(getBadge("five-years"));
  }

  if (hasReachedAnniversary(createdAt, accountAgeMilestoneYears.ten, now)) {
    badges.push(getBadge("ten-years"));
  }

  return badges;
}

export function getAccountAgeDays(createdAt: string, now = new Date()): number {
  const created = Date.parse(createdAt);
  if (Number.isNaN(created) || created > now.getTime()) {
    return 0;
  }

  return Math.floor((now.getTime() - created) / 86_400_000);
}

/** Full anniversaries reached since the account was created. */
export function getCompletedAccountYears(createdAt: string, now = new Date()): number {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime()) || created.getTime() > now.getTime()) {
    return 0;
  }

  let years = now.getUTCFullYear() - created.getUTCFullYear();
  const anniversary = new Date(created);
  anniversary.setUTCFullYear(created.getUTCFullYear() + years);
  if (anniversary.getTime() > now.getTime()) {
    years -= 1;
  }
  return Math.max(0, years);
}

export function getPostMilestoneBadges(postCount: number): CatalogBadge[] {
  if (!Number.isInteger(postCount) || postCount < 1) {
    return [];
  }

  const badges = [getBadge("first-post")];
  if (postCount >= postBadgeMilestones.hundred) {
    badges.push(getBadge("posts-100"));
  }
  if (postCount >= postBadgeMilestones.thousand) {
    badges.push(getBadge("posts-1000"));
  }
  if (postCount >= postBadgeMilestones.tenThousand) {
    badges.push(getBadge("posts-10000"));
  }
  if (postCount >= postBadgeMilestones.fiftyThousand) {
    badges.push(getBadge("posts-50000"));
  }

  return badges;
}

export function getCommentMilestoneBadges(commentCount: number): CatalogBadge[] {
  if (!Number.isInteger(commentCount) || commentCount < 1) {
    return [];
  }

  const badges = [getBadge("first-conversation")];
  if (commentCount >= demoBadgeThresholds.activeConversationalistComments) {
    badges.push(getBadge("active-conversationalist"));
  }
  if (commentCount >= demoBadgeThresholds.conversationRegularComments) {
    badges.push(getBadge("conversation-regular"));
  }
  if (commentCount >= demoBadgeThresholds.conversationLegendComments) {
    badges.push(getBadge("conversation-legend"));
  }
  if (commentCount >= demoBadgeThresholds.conversationLuminaryComments) {
    badges.push(getBadge("conversation-luminary"));
  }

  return badges;
}

export function getCommunityMilestoneBadges(communityDiscussionCount: number): CatalogBadge[] {
  const count = toWholeCount(communityDiscussionCount);
  if (count < 1) {
    return [];
  }

  const badges = [getBadge("community-member")];
  if (count >= demoBadgeThresholds.communityRegularDiscussions) {
    badges.push(getBadge("community-regular"));
  }
  if (count >= demoBadgeThresholds.communityContributorDiscussions) {
    badges.push(getBadge("community-contributor"));
  }
  if (count >= demoBadgeThresholds.communityPillarDiscussions) {
    badges.push(getBadge("community-pillar"));
  }
  if (count >= demoBadgeThresholds.communityCornerstoneDiscussions) {
    badges.push(getBadge("community-cornerstone"));
  }

  return badges;
}

export function getPromptMilestoneBadges(promptResponseCount: number): CatalogBadge[] {
  const count = toWholeCount(promptResponseCount);
  if (count < 1) {
    return [];
  }

  const badges = [getBadge("first-prompt")];
  if (count >= demoBadgeThresholds.promptRegularResponses) {
    badges.push(getBadge("prompt-regular"));
  }
  if (count >= demoBadgeThresholds.promptVeteranResponses) {
    badges.push(getBadge("prompt-veteran"));
  }
  if (count >= demoBadgeThresholds.promptLegendResponses) {
    badges.push(getBadge("prompt-legend"));
  }
  if (count >= demoBadgeThresholds.promptLuminaryResponses) {
    badges.push(getBadge("prompt-luminary"));
  }

  return badges;
}

export function getSupportingBadges({
  activeSubscription = false,
  subscriptionDays = 0
}: {
  activeSubscription?: boolean;
  subscriptionDays?: number;
}): CatalogBadge[] {
  const badges: CatalogBadge[] = [];
  if (activeSubscription) {
    badges.push(getBadge("ad-free-supporter"));
  }
  const days = toWholeCount(subscriptionDays);
  if (days >= supportingSubscriptionDays.oneMonth) {
    badges.push(getBadge("one-month-supporting"));
  }
  if (days >= supportingSubscriptionDays.oneYear) {
    badges.push(getBadge("one-year-supporting"));
  }
  if (days >= supportingSubscriptionDays.threeYears) {
    badges.push(getBadge("three-years-supporting"));
  }
  return badges;
}

export function getFoundingMemberBadge(memberRank: number): CatalogBadge | null {
  return Number.isInteger(memberRank) && memberRank > 0 && memberRank <= FOUNDING_MEMBER_RANK_CUTOFF
    ? getBadge("founding-member")
    : null;
}

export function getEarlySupporterBadge(subscriberRank: number): CatalogBadge | null {
  return Number.isInteger(subscriberRank) && subscriberRank > 0 && subscriberRank <= EARLY_SUPPORTER_SUBSCRIBER_RANK_CUTOFF
    ? getBadge("early-supporter")
    : null;
}

export type ProfileBadgeActivity = {
  createdAt: string;
  now?: Date;
  postCount?: number;
  commentCount?: number;
  communityDiscussionCount?: number;
  promptResponseCount?: number;
  memberRank?: number;
  subscriberRank?: number;
  activeSubscription?: boolean;
  subscriptionDays?: number;
  /** Badges already awarded outside the activity rules, such as Founder. */
  assignedBadgeSlugs?: readonly BadgeSlug[];
};

export type BadgeProgressUnit =
  | "year"
  | "posts"
  | "comments"
  | "community posts"
  | "Daily Pictures"
  | "days";

export type ProfileBadgeProgress = {
  badge: CatalogBadge;
  earned: boolean;
  current: number | null;
  target: number | null;
  unit: BadgeProgressUnit | null;
  /** Why a locked badge has no live progress, when its rule is not tracked yet or has closed. */
  note: string | null;
};

function getBadgeTrackingNote(slug: BadgeSlug, earned: boolean): string | null {
  if (earned) {
    return null;
  }

  switch (slug) {
    case "early-member":
      return "The cutoff date has passed.";
    case "founding-member":
      return "Member rank is not tracked yet.";
    case "early-supporter":
      return "Subscriber order is not tracked yet.";
    case "one-month-supporting":
    case "one-year-supporting":
    case "three-years-supporting":
      return "Subscription time is not tracked across plans yet.";
    default:
      return null;
  }
}

function toWholeCount(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Applies every badge rule to one activity snapshot. UI uses the same result to
 * award badges and to show progress toward locked badges.
 */
export function getProfileBadgeProgress({
  createdAt,
  now = new Date(),
  postCount = 0,
  commentCount = 0,
  communityDiscussionCount = 0,
  promptResponseCount = 0,
  memberRank,
  subscriberRank,
  activeSubscription = false,
  subscriptionDays = 0,
  assignedBadgeSlugs = []
}: ProfileBadgeActivity): ProfileBadgeProgress[] {
  const posts = toWholeCount(postCount);
  const comments = toWholeCount(commentCount);
  const discussions = toWholeCount(communityDiscussionCount);
  const prompts = toWholeCount(promptResponseCount);
  const supportDays = toWholeCount(subscriptionDays);
  const years = getCompletedAccountYears(createdAt, now);
  const earnedSlugs = new Set<BadgeSlug>([
    ...assignedBadgeSlugs,
    ...(getEarlyMemberBadge(createdAt) ? ["early-member" as const] : []),
    ...getAccountAgeBadges(createdAt, now).map((badge) => badge.slug),
    ...getPostMilestoneBadges(posts).map((badge) => badge.slug),
    ...getCommentMilestoneBadges(comments).map((badge) => badge.slug),
    ...getCommunityMilestoneBadges(discussions).map((badge) => badge.slug),
    ...getPromptMilestoneBadges(prompts).map((badge) => badge.slug),
    ...(getFoundingMemberBadge(memberRank ?? 0) ? ["founding-member" as const] : []),
    ...(getEarlySupporterBadge(subscriberRank ?? 0) ? ["early-supporter" as const] : []),
    ...getSupportingBadges({ activeSubscription, subscriptionDays: supportDays }).map((badge) => badge.slug)
  ]);

  const progressRule = (current: number, target: number, unit: BadgeProgressUnit) => ({
    current: Math.min(current, target),
    target,
    unit
  });
  const progressBySlug: Partial<Record<BadgeSlug, { current: number; target: number; unit: BadgeProgressUnit }>> = {
    "one-year": progressRule(years, accountAgeMilestoneYears.one, "year"),
    "five-years": progressRule(years, accountAgeMilestoneYears.five, "year"),
    "ten-years": progressRule(years, accountAgeMilestoneYears.ten, "year"),
    "first-post": progressRule(posts, postBadgeMilestones.first, "posts"),
    "posts-100": progressRule(posts, postBadgeMilestones.hundred, "posts"),
    "posts-1000": progressRule(posts, postBadgeMilestones.thousand, "posts"),
    "posts-10000": progressRule(posts, postBadgeMilestones.tenThousand, "posts"),
    "posts-50000": progressRule(posts, postBadgeMilestones.fiftyThousand, "posts"),
    "first-conversation": progressRule(comments, 1, "comments"),
    "active-conversationalist": progressRule(comments, demoBadgeThresholds.activeConversationalistComments, "comments"),
    "conversation-regular": progressRule(comments, demoBadgeThresholds.conversationRegularComments, "comments"),
    "conversation-legend": progressRule(comments, demoBadgeThresholds.conversationLegendComments, "comments"),
    "conversation-luminary": progressRule(comments, demoBadgeThresholds.conversationLuminaryComments, "comments"),
    "community-member": progressRule(discussions, 1, "community posts"),
    "community-regular": progressRule(discussions, demoBadgeThresholds.communityRegularDiscussions, "community posts"),
    "community-contributor": progressRule(discussions, demoBadgeThresholds.communityContributorDiscussions, "community posts"),
    "community-pillar": progressRule(discussions, demoBadgeThresholds.communityPillarDiscussions, "community posts"),
    "community-cornerstone": progressRule(discussions, demoBadgeThresholds.communityCornerstoneDiscussions, "community posts"),
    "first-prompt": progressRule(prompts, 1, "Daily Pictures"),
    "prompt-regular": progressRule(prompts, demoBadgeThresholds.promptRegularResponses, "Daily Pictures"),
    "prompt-veteran": progressRule(prompts, demoBadgeThresholds.promptVeteranResponses, "Daily Pictures"),
    "prompt-legend": progressRule(prompts, demoBadgeThresholds.promptLegendResponses, "Daily Pictures"),
    "prompt-luminary": progressRule(prompts, demoBadgeThresholds.promptLuminaryResponses, "Daily Pictures")
  };

  return badgeCatalog.map((badge) => {
    const progress = progressBySlug[badge.slug];
    const earned = earnedSlugs.has(badge.slug);
    return {
      badge,
      earned,
      current: progress ? progress.current : null,
      target: progress ? progress.target : null,
      unit: progress ? progress.unit : null,
      note: getBadgeTrackingNote(badge.slug, earned)
    };
  });
}

const badgeProgressUnits: Record<BadgeProgressUnit, readonly [string, string]> = {
  year: ["year", "years"],
  posts: ["post", "posts"],
  comments: ["comment", "comments"],
  "community posts": ["community post", "community posts"],
  "Daily Pictures": ["Daily Picture", "Daily Pictures"],
  days: ["day", "days"]
};

export function formatBadgeProgress({
  current,
  target,
  unit
}: Pick<ProfileBadgeProgress, "current" | "target" | "unit">): string | null {
  if (current === null || target === null || unit === null) {
    return null;
  }

  const [singular, plural] = badgeProgressUnits[unit];
  const label = target === 1 ? singular : plural;
  return `${current.toLocaleString("en-US")} of ${target.toLocaleString("en-US")} ${label}`;
}

export function getProfileBadges(activity: ProfileBadgeActivity): CatalogBadge[] {
  return getProfileBadgeProgress(activity)
    .filter((entry) => entry.earned)
    .map((entry) => entry.badge);
}

export function isHealthyBadgeSystem() {
  return true;
}
