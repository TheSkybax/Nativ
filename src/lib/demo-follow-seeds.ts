import { demoFollowing } from "./demo-data";
import { demoPeople } from "./demo-people";

const demoProfileIds = demoPeople
  .filter((person) => person.hasProfile)
  .map((person) => person.userId);
const communityPersonIds = demoPeople
  .filter((person) => !person.hasProfile)
  .map((person) => person.userId);
const creatorIds = demoPeople
  .filter((person) => person.verified && person.verificationType === "creator")
  .map((person) => person.userId);
const nonCreatorProfileIds = demoProfileIds.filter(
  (userId) => !creatorIds.includes(userId)
);

// The seeded profiles follow a small mix of accounts. The founder keeps the
// fixture follow list so the following feed and API feed stay aligned.
const seededProfileFollowing: Record<string, readonly string[]> = {
  "user-1": [...demoFollowing],
  "user-2": ["user-1", "user-3", "user-4", "user-5", "liker-elena", "liker-paper"],
  "user-3": ["user-1", "user-2", "user-4", "user-5", "user-6", "liker-elena", "liker-paper"],
  "user-4": ["user-1", "user-2", "user-3", "user-5", "liker-elena", "liker-paper"],
  "user-5": ["user-1", "user-3", "user-4", "liker-elena", "liker-paper"],
  "user-6": ["user-1", "user-2", "user-3", "user-5", "liker-elena", "liker-paper"]
};

/**
 * Community names follow two of the Verified Creators on a rotation, two
 * seeded profiles, and two other community names. The rotation is
 * deterministic, so every reload starts from the same graph.
 */
function buildCommunityFollowing() {
  const followingByUser: Record<string, string[]> = {};

  communityPersonIds.forEach((personId, index) => {
    const following: string[] = [];
    const addFollow = (userId: string) => {
      if (
        userId === personId ||
        following.includes(userId) ||
        !seededProfileFollowing[userId] &&
          !communityPersonIds.includes(userId)
      ) {
        return;
      }
      following.push(userId);
    };

    const creatorOffset = index % creatorIds.length;
    addFollow(creatorIds[creatorOffset]);
    addFollow(creatorIds[(creatorOffset + 1) % creatorIds.length]);
    addFollow(nonCreatorProfileIds[index % nonCreatorProfileIds.length]);
    addFollow(nonCreatorProfileIds[(index * 3 + 1) % nonCreatorProfileIds.length]);
    addFollow(communityPersonIds[(index * 5 + 2) % communityPersonIds.length]);
    addFollow(communityPersonIds[(index * 7 + 4) % communityPersonIds.length]);
    followingByUser[personId] = following;
  });

  return followingByUser;
}

const seededFollowingByUserId: Record<string, readonly string[]> = {
  ...seededProfileFollowing,
  ...buildCommunityFollowing()
};

/** The follows a known demo account starts with; new accounts start empty. */
export function getSeededFollowingIds(
  userId: string | null | undefined
): readonly string[] {
  if (!userId) {
    return [];
  }

  return seededFollowingByUserId[userId] ?? [];
}

/** Every account that has a seeded place in the demo follow graph. */
export function getKnownFollowUserIds() {
  return Object.keys(seededFollowingByUserId);
}
