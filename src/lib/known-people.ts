import { buildSession, type AuthSession } from "./auth-session";
import { demoPeople } from "./demo-people";
import {
  createDerivedProfile,
  createKnownPersonProfile,
  type ProfileRecord
} from "./demo-profiles";
import type { PersonMentionPerson } from "./person-mentions";

export type CommunityInviteSource = {
  invites: ReadonlyArray<{ userId: string; email: string }>;
};

/**
 * Builds the accounts behind community invites. One account can be invited to
 * several communities, so each derived user id appears only once.
 */
function getInvitedAccounts(communities: readonly CommunityInviteSource[]) {
  const accounts: AuthSession[] = [];
  const seenIds = new Set<string>();

  for (const community of communities) {
    for (const invite of community.invites) {
      if (seenIds.has(invite.userId)) {
        continue;
      }

      const account = buildSession(invite.email);
      if (account.id !== invite.userId) {
        continue;
      }

      seenIds.add(invite.userId);
      accounts.push(account);
    }
  }

  return accounts;
}

/**
 * Every profile route uses the same catalog: seeded demo profiles, lightweight
 * profiles for community names, profiles for invited people, and the viewer.
 */
export function getSessionProfiles(
  profiles: readonly ProfileRecord[],
  communities: readonly CommunityInviteSource[],
  viewer: AuthSession
) {
  const knownProfiles: ProfileRecord[] = [...profiles];
  const seenIds = new Set(profiles.map((profile) => profile.account.id));

  for (const person of demoPeople) {
    if (person.hasProfile || seenIds.has(person.userId)) {
      continue;
    }

    seenIds.add(person.userId);
    knownProfiles.push(createKnownPersonProfile(person));
  }

  for (const invitedUser of getInvitedAccounts(communities)) {
    if (seenIds.has(invitedUser.id)) {
      continue;
    }

    seenIds.add(invitedUser.id);
    knownProfiles.push(createDerivedProfile(invitedUser));
  }

  const existingViewer = knownProfiles.find(
    (profile) => profile.account.id === viewer.id
  );
  const viewerProfile = existingViewer ?? createDerivedProfile(viewer);
  // Seeded profiles stay first so a seeded username is never shadowed by a
  // derived account; the viewer's profile is still reachable by its unique id.
  const sessionProfiles = existingViewer
    ? knownProfiles
    : [...knownProfiles, viewerProfile];

  return { profiles: sessionProfiles, viewerProfile };
}

/**
 * The list of people that free text can link. It includes the same community
 * and invited people that profile routes resolve, plus the signed-in viewer.
 */
export function getKnownPeople(
  communities: readonly CommunityInviteSource[],
  viewer?: Pick<PersonMentionPerson, "userId" | "displayName" | "username"> | null
): PersonMentionPerson[] {
  const targets: PersonMentionPerson[] = demoPeople.map((person) => ({
    userId: person.userId,
    displayName: person.displayName,
    username: person.username
  }));
  const seenIds = new Set(targets.map((person) => person.userId));

  for (const invitedUser of getInvitedAccounts(communities)) {
    if (seenIds.has(invitedUser.id)) {
      continue;
    }

    seenIds.add(invitedUser.id);
    targets.push({
      userId: invitedUser.id,
      displayName: invitedUser.displayName,
      username: invitedUser.username
    });
  }

  if (viewer) {
    targets.push({
      userId: viewer.userId,
      displayName: viewer.displayName,
      username: viewer.username
    });
  }

  return targets;
}
