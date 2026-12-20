import { demoPeople, type DemoPerson } from "./demo-people";
import {
  getEffectiveFollowingIds,
  getFollowerIds,
  type DemoFollowState
} from "./follow-graph";
import { isBlockedPair } from "./social-rules";

export type ProfileConnections = {
  followers: DemoPerson[];
  verifiedFollowers: DemoPerson[];
  following: DemoPerson[];
};

export type ConnectionViewer = {
  id: string;
  displayName: string;
  username: string;
  avatar: string;
  verified?: boolean;
  verificationType?: DemoPerson["verificationType"];
};

export type ProfileConnectionOptions = {
  targetId: string;
  /** Pair keys for blocks that involve the viewer. */
  blocks?: ReadonlySet<string>;
  /** Session profiles, so invited people resolve in lists and links. */
  extraPeople?: readonly DemoPerson[];
} & (
  | { viewer?: null | undefined; followedUserIds?: undefined }
  | { viewer: ConnectionViewer; followedUserIds: ReadonlySet<string> }
);

/** Copies the profile identity fields used in connection rows and lists. */
export function toConnectionViewer(
  account: ConnectionViewer,
  overrides: { displayName?: string } = {}
): ConnectionViewer {
  return {
    id: account.id,
    displayName: overrides.displayName ?? account.displayName,
    username: account.username,
    avatar: account.avatar,
    verified: account.verified,
    verificationType: account.verificationType
  };
}

export function toConnectionPerson(person: ConnectionViewer): DemoPerson {
  return {
    userId: person.id,
    displayName: person.displayName,
    username: person.username,
    avatar: person.avatar,
    verified: person.verified,
    verificationType: person.verificationType,
    hasProfile: true
  };
}

/**
 * Follower and following lists come straight from the live demo follow graph,
 * so each count always equals the number of rows in its dialog. A new account
 * starts with no connections until it follows someone or is followed.
 */
export function getProfileConnections(
  options: ProfileConnectionOptions
): ProfileConnections {
  const { targetId, extraPeople = [] } = options;
  const viewer = options.viewer ?? null;
  const blocks = options.blocks ?? new Set<string>();
  const state: DemoFollowState | null = options.viewer
    ? {
        viewerId: options.viewer.id,
        followedUserIds: [...options.followedUserIds]
      }
    : null;

  // Session profiles carry the newest names for invited people; the viewer's
  // own live profile always wins so a saved name edit appears in lists.
  const peopleById = new Map<string, DemoPerson>();
  for (const person of extraPeople) {
    peopleById.set(person.userId, person);
  }
  for (const person of demoPeople) {
    if (!peopleById.has(person.userId)) {
      peopleById.set(person.userId, person);
    }
  }
  if (viewer) {
    peopleById.set(viewer.id, toConnectionPerson(viewer));
  }

  const resolvePeople = (userIds: readonly string[], excludeId: string) =>
    userIds.flatMap((userId) => {
      const person = peopleById.get(userId);
      if (!person || userId === excludeId) {
        return [];
      }
      if (viewer && isBlockedPair(viewer.id, userId, blocks)) {
        return [];
      }
      return [person];
    });

  const following = resolvePeople(
    getEffectiveFollowingIds(targetId, state),
    targetId
  );
  const followers = resolvePeople(getFollowerIds(targetId, state), targetId);
  const verifiedFollowers = followers.filter((person) => person.verified);

  return { followers, verifiedFollowers, following };
}
