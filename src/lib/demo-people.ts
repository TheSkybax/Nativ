import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoUsers } from "./demo-data";
import { demoProfiles } from "./demo-profiles";

export type DemoPerson = {
  userId: string;
  displayName: string;
  username: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
  /** Demo follower total; Verified Creators must have a large following. */
  followers?: number;
  /** True only when this account has a profile page to open. */
  hasProfile?: boolean;
};

const profileFollowers = new Map(
  demoProfiles.map((profile) => [profile.account.id, profile.account.followers])
);

const demoProfilePeople: DemoPerson[] = demoUsers.map((user) => ({
  userId: user.id,
  displayName: user.displayName,
  username: user.username,
  avatar: user.avatar,
  verified: user.verified,
  verificationType:
    "verificationType" in user ? user.verificationType : undefined,
  followers: profileFollowers.get(user.id),
  hasProfile: true
}));

/**
 * Community names that appear in likes and connection lists. They do not have
 * profile pages, so their names stay plain text.
 */
export const communityPeople: DemoPerson[] = [
  { userId: "liker-maya", displayName: "Maya Chen", username: "mayachen", avatar: "MC" },
  { userId: "liker-theo", displayName: "Theo Grant", username: "theogrant", avatar: "TG" },
  { userId: "liker-priya", displayName: "Priya Shah", username: "priyashah", avatar: "PS" },
  { userId: "liker-luca", displayName: "Luca Romano", username: "lucaromano", avatar: "LR" },
  { userId: "liker-noor", displayName: "Noor Haddad", username: "noorhaddad", avatar: "NH" },
  { userId: "liker-elena", displayName: "Elena Vidal", username: "elenavidal", avatar: "EV", verified: true, verificationType: "creator", followers: 2500 },
  { userId: "liker-marcus", displayName: "Marcus Reed", username: "marcusreed", avatar: "MR" },
  { userId: "liker-sana", displayName: "Sana Iqbal", username: "sanaiqbal", avatar: "SI" },
  { userId: "liker-ben", displayName: "Ben Okafor", username: "benokafor", avatar: "BO" },
  { userId: "liker-iris", displayName: "Iris Walker", username: "iriswalker", avatar: "IW" },
  { userId: "liker-dani", displayName: "Dani Kim", username: "danikim", avatar: "DK", verified: true, verificationType: "standard" },
  { userId: "liker-omar", displayName: "Omar Farouk", username: "omarfarouk", avatar: "OF" },
  { userId: "liker-grace", displayName: "Grace Liu", username: "graceliu", avatar: "GL" },
  { userId: "liker-felix", displayName: "Felix Bauer", username: "felixbauer", avatar: "FB" },
  { userId: "liker-aria", displayName: "Aria Novak", username: "arianovak", avatar: "AN" },
  { userId: "liker-sam", displayName: "Sam Patel", username: "sampatel", avatar: "SP" },
  { userId: "liker-hana", displayName: "Hana Sato", username: "hanasato", avatar: "HS" },
  { userId: "liker-leo", displayName: "Leo Martins", username: "leomartins", avatar: "LM" },
  { userId: "liker-paper", displayName: "Paper Trail", username: "papertrail", avatar: "PT", verified: true, verificationType: "creator", followers: 1800 },
  { userId: "liker-rumi", displayName: "Rumi Ali", username: "rumiali", avatar: "RA" }
];

export const demoPeople: DemoPerson[] = [...demoProfilePeople, ...communityPeople];

/**
 * Only demo accounts with a profile page get a link. The signed-in viewer also
 * has a profile, including an email-only account that gets a derived one.
 */
export function getDemoPersonProfileHref(
  person: Pick<DemoPerson, "userId" | "hasProfile">,
  viewerId: string | null
) {
  if (!person.hasProfile && person.userId !== viewerId) {
    return null;
  }

  return `/profile?user=${encodeURIComponent(person.userId)}`;
}
