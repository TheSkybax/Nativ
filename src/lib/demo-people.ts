import type { VerificationSealVariant } from "@/components/verified-seal";
import { demoUsers } from "./demo-data";
import { demoProfiles } from "./demo-profiles";
import { getProfileHref } from "./profile-href";

export type DemoPerson = {
  userId: string;
  displayName: string;
  username: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
  /** Demo follower total; Verified Creators must have a large following. */
  followers?: number;
  /** True for seeded demo accounts with profile fixtures and post history. */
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
 * Community names that appear in likes and connection lists. Each one still
 * has a lightweight profile, so their names link to a real profile view.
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
 * Every known person links to a profile: seeded demo accounts, community
 * names, invited people, and the signed-in viewer.
 */
export function getDemoPersonProfileHref(person: Pick<DemoPerson, "userId">) {
  return getProfileHref(person.userId);
}
