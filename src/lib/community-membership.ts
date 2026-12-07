import { VERIFIED_DEMO_USER_ID } from "./auth-session";

export const COMMUNITY_MEMBERSHIP_STORAGE_KEY = "nativ-demo-community-memberships";
export type CommunityMembershipMap = Record<string, string[]>;

export function parseCommunityMembershipMap(raw: string | null): CommunityMembershipMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: CommunityMembershipMap = {};
    for (const [userId, communityIds] of Object.entries(parsed)) {
      if (userId === "__proto__" || userId === "constructor" || userId === "prototype") {
        continue;
      }

      if (!Array.isArray(communityIds) || !communityIds.every((id) => typeof id === "string")) {
        continue;
      }

      map[userId] = [...new Set(communityIds)];
    }
    return map;
  } catch {
    return {};
  }
}

export function serializeCommunityMembershipMap(map: CommunityMembershipMap) {
  return JSON.stringify(map);
}

export type CommunityJoinGate = "allowed" | "sign-in" | "verification";

export function getCommunityJoinGate(
  community: { verifiedOnly: boolean },
  viewer: { verified: boolean } | null
): CommunityJoinGate {
  if (!viewer) {
    return "sign-in";
  }

  return community.verifiedOnly && !viewer.verified ? "verification" : "allowed";
}

// The founder account has been around long enough to have joined the demo
// spaces. Every other account starts with an empty list.
export const FOUNDER_JOINED_COMMUNITY_IDS = ["comm-1", "comm-3"];

export function getDefaultJoinedCommunityIds(userId: string | null) {
  return new Set(userId === VERIFIED_DEMO_USER_ID ? FOUNDER_JOINED_COMMUNITY_IDS : []);
}
