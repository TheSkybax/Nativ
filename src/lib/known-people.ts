import type { AuthSession } from "./auth-session";
import { demoPeople } from "./demo-people";
import {
  createDerivedProfile,
  createKnownPersonProfile,
  type ProfileRecord
} from "./demo-profiles";
import { applyFounderGrantToActor } from "./founder-admin";
import { getBadge } from "./personalization";
import type { PersonMentionPerson } from "./person-mentions";

function applyFounderGrantToProfile(
  profile: ProfileRecord,
  founderGrantIds: readonly string[]
): ProfileRecord {
  if (!founderGrantIds.includes(profile.account.id)) {
    return profile;
  }

  const hasFounderSeal =
    profile.account.verified && profile.account.verificationType === "founder";
  const hasFounderBadge = profile.badges.some((badge) => badge.slug === "founder");
  if (hasFounderSeal && hasFounderBadge) {
    return profile;
  }

  const badges = hasFounderBadge
    ? profile.badges
    : [getBadge("founder"), ...profile.badges];
  const visibleBadgeSlugs = hasFounderBadge
    ? profile.visibleBadgeSlugs
    : ["founder" as const, ...profile.visibleBadgeSlugs.filter((slug) => slug !== "founder")];

  return {
    ...profile,
    account: applyFounderGrantToActor(
      profile.account,
      profile.account.id,
      founderGrantIds
    ),
    badges,
    visibleBadgeSlugs
  };
}

/**
 * Every profile route uses the same catalog: seeded demo profiles, lightweight
 * profiles for community names, and the viewer.
 */
export function getSessionProfiles(
  profiles: readonly ProfileRecord[],
  viewer: AuthSession,
  founderGrantIds: readonly string[] = []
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
  const grantedProfiles = founderGrantIds.length
    ? sessionProfiles.map((profile) =>
        applyFounderGrantToProfile(profile, founderGrantIds)
      )
    : sessionProfiles;
  const grantedViewerProfile =
    grantedProfiles.find((profile) => profile.account.id === viewer.id) ??
    applyFounderGrantToProfile(viewerProfile, founderGrantIds);

  return { profiles: grantedProfiles, viewerProfile: grantedViewerProfile };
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
