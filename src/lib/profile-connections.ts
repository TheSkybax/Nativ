import { demoPeople, type DemoPerson } from "./demo-people";

export type ConnectionProfile = {
  id: string;
  followers: number;
  verifiedFollowers?: number;
  following: number;
};

export type ProfileConnections = {
  followers: DemoPerson[];
  verifiedFollowers: DemoPerson[];
  following: DemoPerson[];
};

function hashText(text: string) {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function rotate<T>(items: readonly T[], offset: number) {
  if (items.length === 0) {
    return [];
  }

  const start = ((offset % items.length) + items.length) % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

/**
 * Demo connection lists are samples from the known demo people. Counts are
 * capped at the profile totals; demo profiles stay at the top, and only those
 * rows get profile links.
 */
export function getProfileConnections(profile: ConnectionProfile): ProfileConnections {
  const candidates = demoPeople.filter((person) => person.userId !== profile.id);
  const hash = hashText(profile.id);
  const profilePeople = candidates.filter((person) => person.hasProfile);
  const community = candidates.filter((person) => !person.hasProfile);
  const verifiedCommunity = community.filter((person) => person.verified);
  const unverifiedCommunity = community.filter((person) => !person.verified);
  // Keep the clickable demo profiles at the top of both lists. The following
  // list rotates only the community names; the follower sample puts known
  // verified people before unverified people.
  const following = [...profilePeople, ...rotate(community, 3 + (hash % 11))];
  const followerLimit = Math.max(0, Math.floor(profile.followers));
  const followingLimit = Math.max(0, Math.floor(profile.following));
  const verifiedFollowerLimit = Math.max(
    0,
    Math.floor(profile.verifiedFollowers ?? 0)
  );
  const hasFollowers = followerLimit > 0;
  const hasVerifiedFollowers = hasFollowers && verifiedFollowerLimit > 0;
  // A zero verified count means the demo follower sample must not contain
  // verified people, or the count and the seals would contradict each other.
  // Keep known verified people before unverified people so the verified list
  // stays a subset of the total follower sample.
  const followerPool = hasVerifiedFollowers
    ? [...profilePeople, ...verifiedCommunity, ...unverifiedCommunity]
    : [
        ...profilePeople.filter((person) => !person.verified),
        ...unverifiedCommunity
      ];
  const followers = hasFollowers ? followerPool.slice(0, followerLimit) : [];
  const verifiedFollowers = hasVerifiedFollowers
    ? followers
        .filter((person) => person.verified)
        .slice(0, verifiedFollowerLimit)
    : [];

  return {
    followers,
    verifiedFollowers,
    following: followingLimit > 0 ? following.slice(0, followingLimit) : []
  };
}
