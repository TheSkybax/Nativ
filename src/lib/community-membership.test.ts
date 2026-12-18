import { describe, expect, it } from "vitest";
import {
  COMMUNITY_MEMBERSHIP_STORAGE_KEY,
  getCommunityJoinGate,
  getDefaultJoinedCommunityIds,
  parseCommunityMembershipMap,
  serializeCommunityMembershipMap
} from "./community-membership";

describe("community join gate", () => {
  it("requires a signed-in account", () => {
    expect(getCommunityJoinGate({ verifiedOnly: false }, null)).toBe("sign-in");
    expect(getCommunityJoinGate({ verifiedOnly: true }, null)).toBe("sign-in");
  });

  it("requires verification for verified-only communities", () => {
    expect(getCommunityJoinGate({ verifiedOnly: true }, { verified: false })).toBe("verification");
    expect(getCommunityJoinGate({ verifiedOnly: true }, { verified: true })).toBe("allowed");
  });

  it("lets unverified accounts join open communities", () => {
    expect(getCommunityJoinGate({ verifiedOnly: false }, { verified: false })).toBe("allowed");
  });

  it("makes private communities invite-only", () => {
    const privateCommunity = { verifiedOnly: false, visibility: "private" as const };

    expect(getCommunityJoinGate(privateCommunity, { verified: true })).toBe("invite");
    expect(
      getCommunityJoinGate({ ...privateCommunity, invited: true }, { verified: true })
    ).toBe("allowed");
    expect(
      getCommunityJoinGate({ ...privateCommunity, isStaff: true }, { verified: true })
    ).toBe("allowed");
    expect(
      getCommunityJoinGate({ ...privateCommunity, joined: true }, { verified: true })
    ).toBe("allowed");
  });

  it("shows the invite gate first for a private Verified Only community", () => {
    const privateVerified = { verifiedOnly: true, visibility: "private" as const };

    expect(getCommunityJoinGate(privateVerified, { verified: false })).toBe("invite");
    expect(
      getCommunityJoinGate({ ...privateVerified, invited: true }, { verified: false })
    ).toBe("verification");
  });

  it("lets joined members leave a verified-only space", () => {
    expect(getCommunityJoinGate({ verifiedOnly: true, joined: true }, { verified: false })).toBe(
      "allowed"
    );
  });

  it("blocks banned accounts even if they still have membership", () => {
    expect(getCommunityJoinGate({ verifiedOnly: false, banned: true }, { verified: true })).toBe(
      "banned"
    );
    expect(
      getCommunityJoinGate(
        { verifiedOnly: false, banned: true, joined: true, isStaff: true },
        { verified: true }
      )
    ).toBe("banned");
    expect(getCommunityJoinGate({ verifiedOnly: false, banned: true }, null)).toBe("sign-in");
  });

  it("blocks kicked accounts during their rejoin cooldown", () => {
    expect(getCommunityJoinGate({ verifiedOnly: false, kicked: true }, { verified: true })).toBe(
      "kicked"
    );
    expect(
      getCommunityJoinGate(
        { verifiedOnly: false, kicked: true, joined: true, isStaff: true },
        { verified: true }
      )
    ).toBe("kicked");
    expect(
      getCommunityJoinGate(
        { verifiedOnly: false, banned: true, kicked: true },
        { verified: true }
      )
    ).toBe("banned");
    expect(
      getCommunityJoinGate({ verifiedOnly: false, kicked: true }, null)
    ).toBe("sign-in");
    expect(
      getCommunityJoinGate({ verifiedOnly: false, kicked: false }, { verified: false })
    ).toBe("allowed");
  });
});

describe("default community memberships", () => {
  it("seeds the founder account only", () => {
    expect([...getDefaultJoinedCommunityIds("user-1")]).toEqual(["comm-1", "comm-3"]);
    expect(getDefaultJoinedCommunityIds("demo-sam").size).toBe(0);
    expect(getDefaultJoinedCommunityIds(null).size).toBe(0);
  });
});

describe("stored community memberships", () => {
  it("round-trips joins by account", () => {
    const map = { "demo-sam": ["comm-1"], "user-1": ["comm-2", "comm-3"] };
    const stored = serializeCommunityMembershipMap(map);

    expect(COMMUNITY_MEMBERSHIP_STORAGE_KEY).toBe("nativ-demo-community-memberships");
    expect(parseCommunityMembershipMap(stored)).toEqual(map);
  });

  it("deduplicates stored ids", () => {
    expect(parseCommunityMembershipMap(JSON.stringify({
      "demo-sam": ["comm-1", "comm-1"]
    }))).toEqual({ "demo-sam": ["comm-1"] });
  });

  it("drops malformed accounts", () => {
    const parsed = parseCommunityMembershipMap(JSON.stringify({
      "demo-sam": ["comm-1", 42],
      "demo-alex": "comm-2",
      "__proto__": ["comm-3"],
      "demo-river": ["comm-4"]
    }));

    expect(parsed).toEqual({ "demo-river": ["comm-4"] });
  });

  it("falls back safely for missing or corrupt storage", () => {
    expect(parseCommunityMembershipMap(null)).toEqual({});
    expect(parseCommunityMembershipMap("not json")).toEqual({});
    expect(parseCommunityMembershipMap("[]")).toEqual({});
  });
});
