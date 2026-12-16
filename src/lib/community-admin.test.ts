import { describe, expect, it } from "vitest";
import { demoCommunities } from "./communities";
import {
  COMMUNITY_STORE_STORAGE_KEY,
  adjustCommunityMemberCount,
  canReadCommunityPosts,
  applyCommunitySettings,
  buildManagedCommunity,
  createCommunityInvite,
  createDemoManagedCommunities,
  getCommunityInviteError,
  getCommunityLeadershipIds,
  getCommunityPostingPolicyLabel,
  getCommunityVisibilityLabel,
  getCommunityViewerRole,
  isCommunityVisibleInDirectory,
  maxCommunityInvites,
  maxCommunityRules,
  mergeCommunitySeeds,
  parseCommunityStore,
  planCommunityCreation,
  serializeCommunityStore
} from "./community-admin";

describe("demo community admin seeds", () => {
  const seeded = createDemoManagedCommunities(demoCommunities);

  it("gives every demo community an admin", () => {
    expect(seeded.map((community) => [community.slug, community.founderId])).toEqual([
      ["calm-communities", "user-1"],
      ["verified-circle", "user-3"],
      ["makers-lab", "user-5"]
    ]);
  });

  it("seeds rules, announcements and a matching moderator count", () => {
    const calm = seeded[0];
    expect(calm.rules).toHaveLength(3);
    expect(calm.announcements).toHaveLength(1);
    expect(calm.moderatorIds).toHaveLength(calm.moderatorCount);
    expect(calm.postingPolicy).toBe("open");
  });

  it("returns a fresh copy, so edits cannot change the seed data", () => {
    const first = createDemoManagedCommunities(demoCommunities);
    first[0].rules[0].text = "Changed";
    first[0].moderatorIds.push("someone");

    const second = createDemoManagedCommunities(demoCommunities);
    expect(second[0].rules[0].text).not.toBe("Changed");
    expect(second[0].moderatorIds).not.toContain("someone");
  });
});

describe("community roles", () => {
  const community = createDemoManagedCommunities(demoCommunities)[0];

  it("makes the founder the admin", () => {
    expect(getCommunityViewerRole(community, "user-1")).toBe("admin");
  });

  it("recognizes moderators and members", () => {
    expect(getCommunityViewerRole(community, "user-2")).toBe("moderator");
    expect(getCommunityViewerRole(community, "user-4")).toBe("member");
  });

  it("keeps signed-out visitors unprivileged", () => {
    expect(getCommunityViewerRole(community, null)).toBe("visitor");
  });

  it("lists the admin with the moderators in the leadership list", () => {
    expect(getCommunityLeadershipIds(community)).toEqual([
      "user-1",
      "user-2",
      "liker-maya",
      "liker-theo"
    ]);
  });

  it("does not list the admin twice if they also appear as a moderator", () => {
    expect(
      getCommunityLeadershipIds({
        founderId: "user-1",
        moderatorIds: ["user-2", "user-1"]
      })
    ).toEqual(["user-1", "user-2"]);
  });
});

describe("new communities", () => {
  const community = buildManagedCommunity(
    {
      name: "Night Sky Photos",
      description: "A place to share night photography.",
      tags: ["photography", "astronomy"],
      visibility: "public"
    },
    {
      id: "community-test",
      slug: "night-sky-photos",
      founderId: "user-7",
      now: new Date("2026-12-12T12:00:00Z")
    }
  );

  it("puts the founder in charge with starter rules", () => {
    expect(community.founderId).toBe("user-7");
    expect(getCommunityViewerRole(community, "user-7")).toBe("admin");
    expect(community.members).toBe(1);
    expect(community.moderatorIds).toEqual([]);
    expect(community.rules).toHaveLength(2);
    expect(community.rules.length).toBeLessThan(maxCommunityRules);
  });

  it("opens public posting and limits private spaces", () => {
    expect(community.postingPolicy).toBe("open");
    expect(
      buildManagedCommunity(
        {
          name: "Quiet Room",
          description: "A private place for a small group.",
          tags: [],
          visibility: "private"
        },
        { id: "community-private", slug: "quiet-room", founderId: "user-7" }
      ).postingPolicy
    ).toBe("members");
  });

  it("labels posting policies for the settings screen", () => {
    expect(getCommunityPostingPolicyLabel("open")).toBe("Anyone");
    expect(getCommunityPostingPolicyLabel("members")).toBe("Members only");
    expect(getCommunityPostingPolicyLabel("verified")).toBe("Verified accounts");
  });

  it("labels the restricted visibility as Verified Only", () => {
    expect(getCommunityVisibilityLabel("public")).toBe("Public");
    expect(getCommunityVisibilityLabel("restricted")).toBe("Verified Only");
    expect(getCommunityVisibilityLabel("private")).toBe("Private");
  });

  it("makes restricted communities verified-only", () => {
    const verifiedCommunity = buildManagedCommunity(
      {
        name: "Verified Room",
        description: "A verified space for careful conversation.",
        tags: [],
        visibility: "restricted"
      },
      { id: "community-verified", slug: "verified-room", founderId: "user-7" }
    );
    expect(verifiedCommunity.verifiedOnly).toBe(true);
    expect(verifiedCommunity.postingPolicy).toBe("verified");

    const privateCommunity = buildManagedCommunity(
      {
        name: "Quiet Room",
        description: "A private place for a small group.",
        tags: [],
        visibility: "private"
      },
      { id: "community-private", slug: "quiet-room", founderId: "user-7" }
    );
    expect(privateCommunity.verifiedOnly).toBe(false);
    expect(privateCommunity.postingPolicy).toBe("members");
  });
});

describe("creation plans", () => {
  const seeded = createDemoManagedCommunities(demoCommunities);

  it("returns the existing community when the name already exists", () => {
    const plan = planCommunityCreation(
      {
        name: "Calm Communities",
        description: "",
        tags: [],
        visibility: "public"
      },
      seeded,
      { id: "community-duplicate", founderId: "user-9" }
    );

    expect(plan.created).toBe(false);
    expect(plan.community.slug).toBe("calm-communities");
  });

  it("creates a new community for a close but different name", () => {
    const plan = planCommunityCreation(
      {
        name: "Calm Community",
        description: "A new place for calm conversations.",
        tags: ["wellbeing"],
        visibility: "public"
      },
      seeded,
      { id: "community-close", founderId: "user-9" }
    );

    expect(plan.created).toBe(true);
    expect(plan.community.slug).toBe("calm-community");
    expect(plan.community.founderId).toBe("user-9");
  });
});

describe("directory visibility", () => {
  const privateCommunity = {
    ...buildManagedCommunity(
      {
        name: "Quiet Room",
        description: "A private place for a small group.",
        tags: [],
        visibility: "private"
      },
      { id: "community-private", slug: "quiet-room", founderId: "user-7" }
    ),
    moderatorIds: ["user-8"],
    moderatorCount: 1
  };

  it("keeps private communities out of the directory for strangers", () => {
    expect(isCommunityVisibleInDirectory(privateCommunity, null, new Set())).toBe(false);
    expect(isCommunityVisibleInDirectory(privateCommunity, "user-9", new Set())).toBe(false);
  });

  it("shows private communities to their admin, moderators and members", () => {
    expect(isCommunityVisibleInDirectory(privateCommunity, "user-7", new Set())).toBe(true);
    expect(isCommunityVisibleInDirectory(privateCommunity, "user-8", new Set())).toBe(true);
    expect(
      isCommunityVisibleInDirectory(privateCommunity, "user-9", new Set(["community-private"]))
    ).toBe(true);
  });

  it("always shows public and restricted communities", () => {
    expect(
      isCommunityVisibleInDirectory(
        { ...privateCommunity, visibility: "public" },
        "user-9",
        new Set()
      )
    ).toBe(true);
    expect(
      isCommunityVisibleInDirectory(
        { ...privateCommunity, visibility: "restricted" },
        "user-9",
        new Set()
      )
    ).toBe(true);
  });
});

describe("private community invites", () => {
  const privateCommunity = buildManagedCommunity(
    {
      name: "Quiet Room",
      description: "A private place for a small group.",
      tags: [],
      visibility: "private"
    },
    { id: "community-private", slug: "quiet-room", founderId: "user-1" }
  );
  const invite = createCommunityInvite(
    "Friend@Example.com",
    new Date("2026-12-12T13:00:00Z")
  );

  it("turns an email into a normalized invite", () => {
    expect(invite).toEqual({
      userId: "demo-friend",
      email: "friend@example.com",
      invitedAt: "2026-12-12T13:00:00.000Z"
    });
  });

  it("lets an invited account find a private community", () => {
    expect(isCommunityVisibleInDirectory(privateCommunity, "demo-friend", new Set())).toBe(false);
    expect(
      isCommunityVisibleInDirectory(
        { ...privateCommunity, invites: [invite!] },
        "demo-friend",
        new Set()
      )
    ).toBe(true);
  });

  it("rejects invalid, duplicate, staff and over-limit invites", () => {
    expect(getCommunityInviteError(privateCommunity, "friend@example.com")).toBeNull();
    expect(getCommunityInviteError(privateCommunity, "not-an-email")).toBe(
      "Enter a valid email address."
    );
    expect(getCommunityInviteError(privateCommunity, "skybax14@gmail.com")).toBe(
      "This person already helps run the community."
    );
    expect(
      getCommunityInviteError({ ...privateCommunity, invites: [invite!] }, "friend@example.com")
    ).toBe("This person already has an invite.");

    const full = {
      ...privateCommunity,
      invites: Array.from({ length: maxCommunityInvites }, (_, index) => ({
        userId: `demo-person-${index}`,
        email: `person-${index}@example.com`,
        invitedAt: "2026-12-12T13:00:00.000Z"
      }))
    };
    expect(getCommunityInviteError(full, "new@example.com")).toContain("up to");
  });

  it("keeps Verified Only in sync with the visibility setting", () => {
    const verified = applyCommunitySettings(privateCommunity, { visibility: "restricted" });
    expect(verified.visibility).toBe("restricted");
    expect(verified.verifiedOnly).toBe(true);
    expect(verified.postingPolicy).toBe("verified");

    const publicSpace = applyCommunitySettings(verified, { visibility: "public" });
    expect(publicSpace.visibility).toBe("public");
    expect(publicSpace.verifiedOnly).toBe(false);
    expect(publicSpace.postingPolicy).toBe("open");

    const privateSpace = applyCommunitySettings(publicSpace, { visibility: "private" });
    expect(privateSpace.postingPolicy).toBe("members");

    const postingOnly = applyCommunitySettings(
      { ...privateCommunity, verifiedOnly: true },
      { postingPolicy: "open" }
    );
    expect(postingOnly.verifiedOnly).toBe(true);
    expect(postingOnly.postingPolicy).toBe("open");
  });

  it("adjusts the member count without going below zero", () => {
    expect(adjustCommunityMemberCount(privateCommunity, 1).members).toBe(2);
    expect(adjustCommunityMemberCount(privateCommunity, -99).members).toBe(0);
  });

  it("parses only valid, unique invites and derives their account id", () => {
    const payload = {
      version: 1,
      communities: [
        {
          ...privateCommunity,
          invites: [
            invite,
            {
              userId: "wrong-id",
              email: "Second@Example.com",
              invitedAt: "2026-12-12T14:00:00.000Z"
            },
            { email: "bad", invitedAt: "2026-12-12T14:00:00.000Z" },
            { email: "skybax14@gmail.com", invitedAt: "2026-12-12T14:00:00.000Z" },
            { email: "third@example.com", invitedAt: "not a date" },
            { ...invite }
          ]
        }
      ]
    };

    const [parsed] = parseCommunityStore(JSON.stringify(payload));
    expect(parsed.invites).toEqual([
      invite,
      {
        userId: "demo-second",
        email: "second@example.com",
        invitedAt: "2026-12-12T14:00:00.000Z"
      }
    ]);
  });
});

describe("community storage", () => {
  const seeded = createDemoManagedCommunities(demoCommunities);

  it("round-trips managed communities", () => {
    const stored = serializeCommunityStore(seeded);
    expect(COMMUNITY_STORE_STORAGE_KEY).toBe("nativ-demo-communities");
    expect(parseCommunityStore(stored)).toEqual(seeded);
  });

  it("falls back safely for missing or corrupt storage", () => {
    expect(parseCommunityStore(null)).toEqual([]);
    expect(parseCommunityStore("not json")).toEqual([]);
    expect(parseCommunityStore("[]")).toEqual([]);
    expect(parseCommunityStore("{}")).toEqual([]);
  });

  it("drops malformed entries and duplicate slugs", () => {
    const payload = {
      version: 1,
      communities: [
        {
          ...seeded[0],
          memberCount: 20
        },
        {
          ...seeded[0]
        },
        {
          ...seeded[1],
          name: ""
        }
      ]
    };

    const parsed = parseCommunityStore(JSON.stringify(payload));
    expect(parsed.map((community) => community.slug)).toEqual(["calm-communities"]);
  });

  it("filters the founder out of the moderator list and derives the count", () => {
    const payload = {
      version: 1,
      communities: [
        {
          ...seeded[0],
          moderatorIds: ["user-1", "user-2", "user-2", "user-4"],
          moderatorCount: 99
        }
      ]
    };

    const [community] = parseCommunityStore(JSON.stringify(payload));
    expect(community.moderatorIds).toEqual(["user-2", "user-4"]);
    expect(community.moderatorCount).toBe(2);
  });

  it("makes saved copies override demo seeds and appends new spaces", () => {
    const edited = {
      ...seeded[0],
      postingPolicy: "members" as const,
      rules: [...seeded[0].rules, { id: "extra-rule", text: "New rule" }]
    };
    const created = buildManagedCommunity(
      {
        name: "Night Sky Photos",
        description: "A place to share night photography.",
        tags: ["photography"],
        visibility: "public"
      },
      { id: "community-new", slug: "night-sky-photos", founderId: "user-7" }
    );

    const merged = mergeCommunitySeeds(seeded, [edited, created]);

    expect(merged).toHaveLength(4);
    expect(merged.find((community) => community.slug === "calm-communities")?.postingPolicy).toBe(
      "members"
    );
    expect(merged.find((community) => community.slug === "night-sky-photos")?.name).toBe(
      "Night Sky Photos"
    );
  });
});

describe("community post access", () => {
  const visitor = { viewerVerified: false, canViewPrivateContent: false };

  it("shows public community posts to everyone", () => {
    expect(canReadCommunityPosts({ visibility: "public" }, visitor)).toBe(true);
  });

  it("shows Verified Only posts to verified accounts only", () => {
    expect(canReadCommunityPosts({ visibility: "restricted" }, visitor)).toBe(false);
    expect(
      canReadCommunityPosts(
        { visibility: "restricted" },
        { ...visitor, viewerVerified: true }
      )
    ).toBe(true);
  });

  it("shows private community posts only through the membership gate", () => {
    expect(canReadCommunityPosts({ visibility: "private" }, visitor)).toBe(false);
    expect(
      canReadCommunityPosts(
        { visibility: "private" },
        { ...visitor, canViewPrivateContent: true }
      )
    ).toBe(true);
  });
});
