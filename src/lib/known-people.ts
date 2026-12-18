import type { AuthSession } from "./auth-session";
import { demoPeople } from "./demo-people";
import {
  createDerivedProfile,
  createKnownPersonProfile,
  type ProfileRecord
} from "./demo-profiles";
import type { PersonMentionPerson } from "./person-mentions";

/**
 * Every profile route uses the same catalog: seeded demo profiles, lightweight
 * profiles for community names, and the viewer.
 */
export function getSessionProfiles(
  profiles: readonly ProfileRecord[],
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
 * names that profile routes resolve, plus the signed-in viewer.
 */
export function getKnownPeople(
  viewer?: Pick<PersonMentionPerson, "userId" | "displayName" | "username"> | null
): PersonMentionPerson[] {
  const targets: PersonMentionPerson[] = demoPeople.map((person) => ({
    userId: person.userId,
    displayName: person.displayName,
    username: person.username
  }));

  if (viewer) {
    targets.push({
      userId: viewer.userId,
      displayName: viewer.displayName,
      username: viewer.username
    });
  }

  return targets;
}
