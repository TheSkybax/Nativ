import { describe, expect, it } from "vitest";
import { demoCommunities } from "./communities";
import {
  COMMUNITY_STORE_STORAGE_KEY,
  adjustCommunityMemberCount,
  banCommunityMember,
  canModerateCommunityMember,
  canReadCommunityPosts,
  applyCommunitySettings,
  buildManagedCommunity,
  clearKickedCommunityMember,
  communityKickRejoinCooldownDays,
  communityKickRejoinCooldownMs,
  createCommunityInvite,
  createDemoManagedCommunities,
  getCommunityInviteError,
  getCommunityLeadershipIds,
  getCommunityPostingPolicyLabel,
  getCommunityVisibilityLabel,
  formatCommunityKickRemainingTime,
  getCommunitiesVisibleToViewer,
  getCommunityKickCooldownRemainingMs,
  getCommunityKickHistory,
  getCommunityKickNotice,
  getCommunityViewerRole,
  getCommunityVisibleTabs,
  getLatestBanReason,
  isCommunityKickCooldownActive,
  isCommunityBanned,
  isCommunityRemovedMember,
  isCommunityVisibleInDirectory,
  kickCommunityMember,
  maxCommunityModerationReasonLength,
  recordDeletedCommunityPost,
  unbanCommunityMember,
  isValidCommunityUsername,
  maxCommunityRules,
  mergeCommunitySeeds,
  normalizeCommunityUsername,
  parseCommunityStore,
  planCommunityCreation,
  resolveCommunityInviteUser,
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
    expect(calm.bannedUserIds).toEqual([]);
    expect(calm.bannedStaffUserIds).toEqual([]);
    expect(calm.kickedUserIds).toEqual([]);
    expect(calm.kickedUntilByUserId).toEqual({});
    expect(calm.auditLog).toEqual([]);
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

  it("shows tabs by role and hides the nav for regular members", () => {
    expect(getCommunityVisibleTabs("admin")).toEqual([
      "overview",
      "rules",
      "announcements",
      "settings",
      "audit"
    ]);
    expect(getCommunityVisibleTabs("moderator")).toEqual(["overview", "settings", "audit"]);
    expect(getCommunityVisibleTabs("member")).toEqual([]);
    expect(getCommunityVisibleTabs("visitor")).toEqual([]);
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
    expect(getCommunityPostingPolicyLabel("open")).toBe("Members");
    expect(getCommunityPostingPolicyLabel("members")).toBe("Members");
    expect(getCommunityPostingPolicyLabel("verified")).toBe("Verified members");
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

  it("hides a community from banned people", () => {
    for (const visibility of ["public", "restricted", "private"] as const) {
      const community = {
        ...privateCommunity,
        visibility,
        bannedUserIds: ["user-9"]
      };
      expect(isCommunityVisibleInDirectory(community, "user-9", new Set(["community-private"]))).toBe(
        false
      );
      expect(isCommunityVisibleInDirectory(community, "user-4", new Set())).toBe(
        visibility !== "private"
      );
    }
  });

  it("filters a community list to the spaces one viewer can see", () => {
    const publicCommunity = {
      ...privateCommunity,
      id: "community-public",
      visibility: "public" as const,
      bannedUserIds: ["user-9"]
    };
    const restrictedCommunity = {
      ...privateCommunity,
      id: "community-restricted",
      visibility: "restricted" as const
    };
    const privateHidden = { ...privateCommunity, id: "community-private" };
    const all = [publicCommunity, restrictedCommunity, privateHidden];

    expect(getCommunitiesVisibleToViewer(all, "user-9", new Set())).toEqual([
      restrictedCommunity
    ]);
    expect(
      getCommunitiesVisibleToViewer(all, "user-1", new Set(["community-private"]))
    ).toEqual(all);
  });
});

describe("community invites", () => {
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
    " @FieldNotes ",
    new Date("2026-12-12T13:00:00Z")
  );

  it("turns an existing username into a normalized invite", () => {
    expect(invite).toEqual({
      userId: "user-4",
      username: "fieldnotes",
      invitedAt: "2026-12-12T13:00:00.000Z"
    });
  });

  it("resolves existing usernames and rejects unknown names", () => {
    expect(resolveCommunityInviteUser("@Horizon")).toMatchObject({
      userId: "user-3",
      username: "horizon",
      displayName: "Maya H."
    });
    expect(resolveCommunityInviteUser("maya")).toBeNull();
    expect(resolveCommunityInviteUser("feldnotes")).toBeNull();
    expect(createCommunityInvite("feldnotes")).toBeNull();
    expect(normalizeCommunityUsername("  @New_Friend ")).toBe("new_friend");
    expect(isValidCommunityUsername("@New_Friend")).toBe(true);
    expect(isValidCommunityUsername("Maya Chen")).toBe(false);
  });

  it("lets an invited account find a private community", () => {
    expect(isCommunityVisibleInDirectory(privateCommunity, "user-4", new Set())).toBe(false);
    expect(
      isCommunityVisibleInDirectory(
        { ...privateCommunity, invites: [invite!] },
        "user-4",
        new Set()
      )
    ).toBe(true);
  });

  it("rejects invalid, unknown, duplicate, and staff usernames", () => {
    expect(getCommunityInviteError(privateCommunity, "horizon")).toBeNull();
    expect(getCommunityInviteError(privateCommunity, "")).toBe("Enter a username.");
    expect(getCommunityInviteError(privateCommunity, "not a username")).toBe(
      "Enter a valid username."
    );
    expect(getCommunityInviteError(privateCommunity, "Maya Chen")).toBe(
      "Enter a valid username."
    );
    expect(getCommunityInviteError(privateCommunity, "friend@example.com")).toBe(
      "Enter a valid username."
    );
    expect(getCommunityInviteError(privateCommunity, "maya")).toBe(
      "No account found with that username."
    );
    expect(getCommunityInviteError(privateCommunity, "feldnotes")).toBe(
      "No account found with that username."
    );
    expect(getCommunityInviteError(privateCommunity, "calvinm")).toBe(
      "This person already helps run the community."
    );
    expect(
      getCommunityInviteError(
        { ...privateCommunity, moderatorIds: ["user-2"] },
        "dragonfire"
      )
    ).toBe("This person already helps run the community.");
    expect(
      getCommunityInviteError({ ...privateCommunity, invites: [invite!] }, "@FieldNotes")
    ).toBe("This person already has an invite.");
  });

  it("allows invites beyond the old limit", () => {
    const many = {
      ...privateCommunity,
      invites: Array.from({ length: 80 }, (_, index) => ({
        userId: `demo-person${index}`,
        username: `person${index}`,
        invitedAt: "2026-12-12T13:00:00.000Z"
      }))
    };

    expect(getCommunityInviteError(many, "horizon")).toBeNull();
    expect(createCommunityInvite("horizon")).not.toBeNull();
  });

  it("allows invites on public and Verified Only communities too", () => {
    const publicCommunity = { ...privateCommunity, visibility: "public" as const };
    const restrictedCommunity = { ...privateCommunity, visibility: "restricted" as const };

    expect(getCommunityInviteError(publicCommunity, "horizon")).toBeNull();
    expect(getCommunityInviteError(restrictedCommunity, "horizon")).toBeNull();
    expect(
      getCommunityInviteError(
        { ...publicCommunity, invites: [invite!] },
        "FieldNotes"
      )
    ).toBe("This person already has an invite.");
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

  it("parses username invites and turns older email invites into usernames", () => {
    const payload = {
      version: 1,
      communities: [
        {
          ...privateCommunity,
          invites: [
            invite,
            {
              userId: "wrong-id",
              username: "@Horizon",
              invitedAt: "2026-12-12T14:00:00.000Z"
            },
            { username: "Maya Chen", invitedAt: "2026-12-12T14:00:00.000Z" },
            { username: "friend@example.com", invitedAt: "2026-12-12T14:00:00.000Z" },
            { username: "maya", invitedAt: "2026-12-12T14:00:00.000Z" },
            { username: "calvinm", invitedAt: "2026-12-12T14:00:00.000Z" },
            { username: "datum", invitedAt: "not a date" },
            { username: "datum", invitedAt: "2026-12-12T14:00:00.000Z" },
            {
              email: "Studio@Nativ.app",
              invitedAt: "2026-12-12T15:00:00.000Z"
            },
            {
              email: "friend@example.com",
              invitedAt: "2026-12-12T15:00:00.000Z"
            },
            { ...invite }
          ]
        }
      ]
    };

    const [parsed] = parseCommunityStore(JSON.stringify(payload));
    expect(parsed.invites).toEqual([
      invite,
      {
        userId: "user-3",
        username: "horizon",
        invitedAt: "2026-12-12T14:00:00.000Z"
      },
      {
        userId: "user-5",
        username: "studionorth",
        invitedAt: "2026-12-12T15:00:00.000Z"
      }
    ]);
  });
});

describe("community moderation", () => {
  const base = {
    ...createDemoManagedCommunities(demoCommunities)[0],
    members: 10,
    invites: [
      {
        userId: "user-3",
        username: "horizon",
        invitedAt: "2026-12-12T13:00:00.000Z"
      }
    ]
  };

  it("lets the admin kick or ban moderators and members", () => {
    const kicked = kickCommunityMember(base, "user-1", "user-2");
    expect(kicked.moderatorIds).not.toContain("user-2");
    expect(kicked.moderatorCount).toBe(base.moderatorIds.length - 1);
    expect(kicked.kickedUserIds).toEqual(["user-2"]);
    expect(kicked.members).toBe(9);

    const banned = banCommunityMember(base, "user-1", "user-2");
    expect(banned.moderatorIds).not.toContain("user-2");
    expect(banned.moderatorCount).toBe(base.moderatorIds.length - 1);
    expect(banned.bannedUserIds).toEqual(["user-2"]);
    expect(banned.bannedStaffUserIds).toEqual(["user-2"]);
    expect(banned.kickedUserIds).toEqual([]);
    expect(banned.members).toBe(9);
  });

  it("logs kick and ban reasons and clears the reason after unban", () => {
    const kicked = kickCommunityMember(base, "user-1", "user-3", {
      reason: "  Spam links  ",
      now: "2026-12-18T10:00:00.000Z"
    });
    expect(kicked.auditLog[0]).toMatchObject({
      action: "member-kicked",
      actorId: "user-1",
      targetUserId: "user-3",
      reason: "Spam links",
      createdAt: "2026-12-18T10:00:00.000Z"
    });

    const banned = banCommunityMember(base, "user-1", "user-3", {
      reason: "Harassment",
      now: "2026-12-18T10:05:00.000Z"
    });
    expect(banned.auditLog[0]).toMatchObject({
      action: "member-banned",
      actorId: "user-1",
      targetUserId: "user-3",
      reason: "Harassment",
      createdAt: "2026-12-18T10:05:00.000Z"
    });
    expect(banned.auditLog).toHaveLength(1);
    expect(getLatestBanReason(banned, "user-3")).toBe("Harassment");
    expect(getLatestBanReason(banned, "user-4")).toBe("");

    const longReason = "x".repeat(maxCommunityModerationReasonLength + 20);
    const trimmed = banCommunityMember(base, "user-1", "user-4", {
      reason: longReason
    });
    expect(trimmed.auditLog[0].reason).toHaveLength(maxCommunityModerationReasonLength);

    const unbanned = unbanCommunityMember(banned, "user-1", "user-3", {
      now: "2026-12-18T10:10:00.000Z"
    });
    expect(unbanned.auditLog[0]).toMatchObject({
      action: "member-unbanned",
      actorId: "user-1",
      targetUserId: "user-3"
    });
    expect(getLatestBanReason(unbanned, "user-3")).toBe("");

    const rebanned = banCommunityMember(unbanned, "user-1", "user-3");
    expect(getLatestBanReason(rebanned, "user-3")).toBe("");
    expect(banCommunityMember(base, "user-2", "user-1", { reason: "No" })).toBe(base);
  });

  it("logs deleted posts for the author and for staff with delete rights", () => {
    const now = "2026-12-18T11:00:00.000Z";
    const deletedPost = {
      id: "post-test",
      authorId: "user-4",
      preview: "  A post   that\nwas deleted  "
    };

    const byAuthor = recordDeletedCommunityPost(base, "user-4", deletedPost, { now });
    expect(byAuthor.auditLog[0]).toMatchObject({
      action: "post-deleted",
      actorId: "user-4",
      targetUserId: "user-4",
      postId: "post-test",
      postPreview: "A post that was deleted",
      createdAt: now
    });

    const byAdmin = recordDeletedCommunityPost(base, "user-1", deletedPost, { now });
    expect(byAdmin.auditLog[0]).toMatchObject({ action: "post-deleted", actorId: "user-1" });

    const byModerator = recordDeletedCommunityPost(base, "user-2", deletedPost, { now });
    expect(byModerator.auditLog[0]).toMatchObject({ action: "post-deleted", actorId: "user-2" });

    // Moderators cannot log deleting posts by the admin or other moderators.
    expect(
      recordDeletedCommunityPost(
        base,
        "user-2",
        { ...deletedPost, authorId: "liker-maya" },
        { now }
      )
    ).toBe(base);
    expect(
      recordDeletedCommunityPost(base, "user-2", { ...deletedPost, authorId: "user-1" }, { now })
    ).toBe(base);
    expect(
      recordDeletedCommunityPost(base, "user-3", deletedPost, { now })
    ).toBe(base);

    const bannedAuthor = banCommunityMember(base, "user-1", "user-4");
    expect(recordDeletedCommunityPost(bannedAuthor, "user-4", deletedPost, { now })).toBe(
      bannedAuthor
    );

    const emptyPreview = recordDeletedCommunityPost(
      base,
      "user-4",
      { ...deletedPost, preview: "   " },
      { now }
    );
    expect(emptyPreview.auditLog[0].postPreview).toBe("Post");
  });

  it("keeps an admin-banned moderator out of moderator reach", () => {
    const banned = banCommunityMember(base, "user-1", "user-2");

    expect(canModerateCommunityMember(banned, "user-3", "user-2")).toBe(false);
    expect(canModerateCommunityMember(banned, "liker-maya", "user-2")).toBe(false);
    expect(canModerateCommunityMember(banned, "user-1", "user-2")).toBe(true);
    expect(unbanCommunityMember(banned, "user-3", "user-2")).toBe(banned);

    const unbanned = unbanCommunityMember(banned, "user-1", "user-2");
    expect(unbanned.bannedUserIds).toEqual([]);
    expect(unbanned.bannedStaffUserIds).toEqual([]);
    expect(unbanned.moderatorIds).not.toContain("user-2");

    const [parsed] = parseCommunityStore(
      JSON.stringify({
        version: 1,
        communities: [
          {
            ...banned,
            kickedUserIds: [],
            invites: []
          }
        ]
      })
    );
    expect(parsed.bannedStaffUserIds).toEqual(["user-2"]);
  });

  it("lets moderators manage members but not other staff", () => {
    expect(canModerateCommunityMember(base, "user-2", "user-3")).toBe(true);
    expect(canModerateCommunityMember(base, "user-2", "liker-maya")).toBe(false);
    expect(canModerateCommunityMember(base, "user-2", "user-1")).toBe(false);
    expect(canModerateCommunityMember(base, "user-2", "user-2")).toBe(false);
    expect(canModerateCommunityMember(base, "user-3", "user-4")).toBe(false);

    const kicked = kickCommunityMember(base, "user-2", "user-3");
    expect(kicked.kickedUserIds).toEqual(["user-3"]);
    expect(kicked.invites).toEqual([]);
    expect(kicked.members).toBe(9);

    const banned = banCommunityMember(base, "user-2", "user-3");
    expect(banned.bannedUserIds).toEqual(["user-3"]);
    expect(banned.invites).toEqual([]);
    expect(banCommunityMember(base, "user-2", "liker-maya")).toBe(base);
    expect(banCommunityMember(base, "user-2", "user-1")).toBe(base);
  });

  it("counts one removal when a kicked member is banned", () => {
    const kicked = kickCommunityMember(base, "user-1", "user-3", {
      now: "2026-12-18T10:00:00.000Z"
    });
    expect(kicked.kickedUntilByUserId["user-3"]).toBe("2026-12-25T10:00:00.000Z");
    const banned = banCommunityMember(kicked, "user-1", "user-3");

    expect(banned.kickedUserIds).toEqual([]);
    expect(banned.kickedUntilByUserId).toEqual({});
    expect(banned.bannedUserIds).toEqual(["user-3"]);
    expect(banned.members).toBe(9);
  });

  it("blocks a kicked member from rejoining for seven days", () => {
    const kickedAt = "2026-12-18T10:00:00.000Z";
    const kicked = kickCommunityMember(base, "user-1", "user-3", { now: kickedAt });
    const start = Date.parse(kickedAt);

    expect(communityKickRejoinCooldownDays).toBe(7);
    expect(kicked.kickedUntilByUserId["user-3"]).toBe("2026-12-25T10:00:00.000Z");
    expect(getCommunityKickCooldownRemainingMs(kicked, "user-3", start)).toBe(
      communityKickRejoinCooldownMs
    );
    expect(
      isCommunityKickCooldownActive(kicked, "user-3", start + communityKickRejoinCooldownMs - 1)
    ).toBe(true);
    expect(
      isCommunityKickCooldownActive(kicked, "user-3", start + communityKickRejoinCooldownMs)
    ).toBe(false);
    expect(getCommunityKickCooldownRemainingMs(kicked, "user-4", start)).toBe(0);
    expect(isCommunityKickCooldownActive(base, "user-3", start)).toBe(false);

    expect(formatCommunityKickRemainingTime(communityKickRejoinCooldownMs)).toBe("7 days");
    expect(formatCommunityKickRemainingTime(25 * 60 * 60 * 1000)).toBe("1 day 1 hour");
    expect(formatCommunityKickRemainingTime(5 * 60 * 60 * 1000)).toBe("5 hours");
    expect(formatCommunityKickRemainingTime(60 * 60 * 1000)).toBe("1 hour");
    expect(formatCommunityKickRemainingTime(30 * 60 * 1000)).toBe("less than an hour");
    expect(formatCommunityKickRemainingTime(0)).toBe("0 hours");
    expect(getCommunityKickNotice("Maya H.", "Calm Communities")).toBe(
      "Maya H. was kicked from Calm Communities. They can rejoin in 7 days."
    );

    expect(
      clearKickedCommunityMember(kicked, "user-3", { now: "2026-12-25T09:59:59.999Z" })
    ).toBe(kicked);
    const cleared = clearKickedCommunityMember(kicked, "user-3", {
      now: "2026-12-25T10:00:00.000Z"
    });
    expect(cleared.kickedUserIds).toEqual([]);
    expect(cleared.kickedUntilByUserId).toEqual({});
  });

  it("unbans people and clears a kick when they join again", () => {
    const banned = banCommunityMember(base, "user-1", "user-3");
    const unbanned = unbanCommunityMember(banned, "user-1", "user-3");
    expect(unbanned.bannedUserIds).toEqual([]);
    expect(unbanned.members).toBe(9);

    const kicked = kickCommunityMember(base, "user-1", "user-3", {
      now: "2026-12-18T10:00:00.000Z"
    });
    const cleared = clearKickedCommunityMember(kicked, "user-3", {
      now: "2026-12-25T10:00:00.000Z"
    });
    expect(cleared.kickedUserIds).toEqual([]);
    expect(cleared.kickedUntilByUserId).toEqual({});
  });

  it("keeps the admin safe and ignores repeated removal", () => {
    expect(kickCommunityMember(base, "user-1", "user-1")).toBe(base);
    expect(kickCommunityMember(base, "user-2", "user-1")).toBe(base);
    expect(banCommunityMember(base, "user-1", "")).toBe(base);
    expect(banCommunityMember(base, "user-1", "user-1")).toBe(base);

    const kicked = kickCommunityMember(base, "user-1", "user-3");
    expect(kickCommunityMember(kicked, "user-1", "user-3")).toBe(kicked);
    expect(banCommunityMember(kicked, "user-1", "user-3").members).toBe(9);
  });

  it("detects banned and removed accounts", () => {
    const banned = banCommunityMember(base, "user-1", "user-3");

    expect(isCommunityBanned(banned, "user-3")).toBe(true);
    expect(isCommunityBanned(banned, "user-4")).toBe(false);
    expect(isCommunityBanned(banned, null)).toBe(false);
    expect(isCommunityRemovedMember(banned, "user-3")).toBe(true);
    expect(isCommunityRemovedMember(base, "user-3")).toBe(false);
  });

  it("does not invite a banned account and drops old invites to banned accounts", () => {
    const banned = banCommunityMember(base, "user-1", "user-3");

    expect(getCommunityInviteError(banned, "horizon")).toBe(
      "This person is banned from the community."
    );

    const [parsed] = parseCommunityStore(
      JSON.stringify({
        version: 1,
        communities: [
          {
            ...base,
            invites: [
              { userId: "user-3", username: "horizon", invitedAt: "2026-12-12T13:00:00.000Z" },
              { userId: "user-4", username: "fieldnotes", invitedAt: "2026-12-12T14:00:00.000Z" }
            ],
            bannedUserIds: ["user-3"]
          }
        ]
      })
    );
    expect(parsed.invites.map((invite) => invite.userId)).toEqual(["user-4"]);
  });

  it("parses and sanitizes saved moderation lists", () => {
    const payload = {
      version: 1,
      communities: [
        {
          ...base,
          bannedUserIds: ["user-3", "user-3", "user-1", "user-2", "", 42],
          bannedStaffUserIds: ["user-3", "user-4", "user-3", "user-2", "user-1", 42],
          kickedUserIds: ["user-4", "user-4", "user-5", "user-1"],
          kickedUntilByUserId: {
            "user-4": "2026-12-25T10:00:00.000Z",
            "user-5": "not a date",
            "user-1": "2026-12-25T10:00:00.000Z",
            extra: "2026-12-25T10:00:00.000Z"
          },
          auditLog: [
            {
              id: "audit-1",
              action: "post-deleted",
              actorId: "user-1",
              targetUserId: "user-4",
              postId: "post-1",
              postPreview: "Deleted text",
              createdAt: "2026-12-18T10:00:00.000Z"
            },
            {
              id: "audit-1",
              action: "member-banned",
              actorId: "user-2",
              targetUserId: "user-3",
              createdAt: "2026-12-18T10:01:00.000Z"
            },
            {
              id: "audit-2",
              action: "member-banned",
              actorId: "user-2",
              targetUserId: "user-3",
              reason: "Spam",
              createdAt: "2026-12-18T10:05:00.000Z"
            },
            {
              id: "audit-3",
              action: "unknown-action",
              actorId: "user-1",
              createdAt: "2026-12-18T10:06:00.000Z"
            },
            {
              id: "audit-4",
              action: "member-kicked",
              actorId: "user-1",
              targetUserId: "user-5",
              createdAt: "not a date"
            }
          ]
        },
        {
          ...base,
          slug: "legacy-space",
          bannedUserIds: undefined,
          bannedStaffUserIds: undefined,
          kickedUserIds: undefined,
          auditLog: undefined
        }
      ]
    };

    const [parsed, legacy] = parseCommunityStore(JSON.stringify(payload), {
      now: Date.parse("2026-12-18T10:00:00.000Z")
    });
    expect(parsed.bannedUserIds).toEqual(["user-3"]);
    expect(parsed.bannedStaffUserIds).toEqual(["user-3"]);
    expect(parsed.kickedUserIds).toEqual(["user-4", "user-5"]);
    expect(parsed.kickedUntilByUserId).toEqual({
      "user-4": "2026-12-25T10:00:00.000Z",
      "user-5": "2026-12-25T10:00:00.000Z"
    });
    expect(parsed.auditLog).toHaveLength(2);
    expect(parsed.auditLog[0]).toMatchObject({
      id: "audit-1",
      action: "post-deleted",
      postPreview: "Deleted text"
    });
    expect(parsed.auditLog[1]).toMatchObject({
      id: "audit-2",
      action: "member-banned",
      reason: "Spam"
    });
    expect(legacy.bannedUserIds).toEqual([]);
    expect(legacy.bannedStaffUserIds).toEqual([]);
    expect(legacy.kickedUserIds).toEqual([]);
    expect(legacy.kickedUntilByUserId).toEqual({});
    expect(legacy.auditLog).toEqual([]);
  });

  it("migrates saved kicks without a cooldown timestamp", () => {
    const [fromAudit] = parseCommunityStore(
      JSON.stringify({
        version: 1,
        communities: [
          {
            ...base,
            kickedUserIds: ["user-4"],
            kickedUntilByUserId: undefined,
            auditLog: [
              {
                id: "audit-kick",
                action: "member-kicked",
                actorId: "user-1",
                targetUserId: "user-4",
                createdAt: "2026-12-18T10:00:00.000Z"
              }
            ]
          }
        ]
      }),
      { now: Date.parse("2026-12-20T00:00:00.000Z") }
    );
    expect(fromAudit.kickedUntilByUserId).toEqual({
      "user-4": "2026-12-25T10:00:00.000Z"
    });

    const [withoutAudit] = parseCommunityStore(
      JSON.stringify({
        version: 1,
        communities: [
          {
            ...base,
            kickedUserIds: ["user-4"],
            kickedUntilByUserId: undefined,
            auditLog: []
          }
        ]
      }),
      { now: Date.parse("2026-12-18T12:00:00.000Z") }
    );
    expect(withoutAudit.kickedUntilByUserId).toEqual({
      "user-4": "2026-12-25T12:00:00.000Z"
    });
  });

  it("collects kick history with times and reasons, newest first", () => {
    const firstKick = kickCommunityMember(base, "user-1", "user-4", {
      reason: "Spam links",
      now: "2026-12-18T10:00:00.000Z"
    });
    const cleared = clearKickedCommunityMember(firstKick, "user-4", {
      now: "2026-12-25T10:00:00.000Z"
    });
    const secondKick = kickCommunityMember(cleared, "user-1", "user-4", {
      reason: "Repeated spam",
      now: "2026-12-26T12:30:00.000Z"
    });
    const banned = banCommunityMember(secondKick, "user-1", "user-3", {
      reason: "Harassment",
      now: "2026-12-27T09:00:00.000Z"
    });

    expect(getCommunityKickHistory(banned)).toMatchObject([
      {
        action: "member-kicked",
        actorId: "user-1",
        targetUserId: "user-4",
        reason: "Repeated spam",
        createdAt: "2026-12-26T12:30:00.000Z"
      },
      {
        action: "member-kicked",
        actorId: "user-1",
        targetUserId: "user-4",
        reason: "Spam links",
        createdAt: "2026-12-18T10:00:00.000Z"
      }
    ]);
    expect(getCommunityKickHistory(base)).toEqual([]);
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
