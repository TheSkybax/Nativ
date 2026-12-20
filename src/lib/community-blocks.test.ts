import { describe, expect, it } from "vitest";
import {
  buildManagedCommunity,
  isCommunityVisibleInDirectory
} from "./community-admin";
import {
  canViewCommunityPost,
  canViewCommunityPostInFollowing
} from "./community-posts";
import {
  canViewCommunityPostAuthor,
  isCommunityOwnerBlocked
} from "./community-blocks";
import { isPostFromBlockedUser } from "./social-rules";

const community = {
  ...buildManagedCommunity(
    {
      name: "Test Space",
      description: "A space with an owner, a moderator, and members.",
      tags: ["test"],
      visibility: "public"
    },
    { id: "comm-test", slug: "test-space", founderId: "user-1" }
  ),
  moderatorIds: ["user-2"],
  moderatorCount: 1
};

const ownerPost = { communityId: "comm-test", authorId: "user-1", visibility: "everyone" };
const moderatorPost = { communityId: "comm-test", authorId: "user-2", visibility: "everyone" };
const memberPost = { communityId: "comm-test", authorId: "user-3", visibility: "everyone" };
const otherMemberPost = { communityId: "comm-test", authorId: "user-4", visibility: "everyone" };

const memberViewer = { id: "user-3", verified: true };
const moderatorViewer = { id: "user-2", verified: true };

describe("community block rules", () => {
  it("hides the community from the directory when either side blocks the owner", () => {
    const blocks = new Set(["user-1:user-3"]);

    expect(isCommunityOwnerBlocked(community, "user-3", blocks)).toBe(true);
    // The admin still runs their own community; only the other person loses access.
    expect(isCommunityOwnerBlocked(community, "user-1", blocks)).toBe(false);
    expect(isCommunityOwnerBlocked(community, "user-4", blocks)).toBe(false);

    expect(
      isCommunityVisibleInDirectory(community, "user-3", new Set(["comm-test"]), blocks)
    ).toBe(false);
    expect(
      isCommunityVisibleInDirectory(community, "user-1", new Set(), blocks)
    ).toBe(true);
    expect(
      isCommunityVisibleInDirectory(community, "user-4", new Set(), blocks)
    ).toBe(true);
  });

  it("hides a private community from a member blocked with the owner", () => {
    const privateCommunity = {
      ...community,
      visibility: "private" as const,
      invites: []
    };
    const blocks = new Set(["user-1:user-3"]);

    expect(
      isCommunityVisibleInDirectory(
        privateCommunity,
        "user-3",
        new Set(["comm-test"]),
        blocks
      )
    ).toBe(false);
  });

  it("removes community and Following access for the person blocked with the owner", () => {
    const blocks = new Set(["user-1:user-3"]);
    const member = { id: "user-3", verified: true };
    const joined = new Set(["comm-test"]);

    expect(
      canViewCommunityPost(memberPost, member, [community], joined, { blocks })
    ).toBe(false);
    expect(
      canViewCommunityPost(ownerPost, member, [community], joined, { blocks })
    ).toBe(false);
    expect(
      canViewCommunityPostInFollowing(
        memberPost,
        member,
        [community],
        joined,
        new Set(),
        blocks
      )
    ).toBe(false);
    expect(
      canViewCommunityPost(
        memberPost,
        { id: "user-4", verified: true },
        [community],
        joined,
        { blocks }
      )
    ).toBe(true);
  });

  it("lets the admin still see a blocked member's posts inside the community", () => {
    const blocks = new Set(["user-1:user-3"]);

    expect(canViewCommunityPostAuthor(community, memberPost, "user-1", blocks)).toBe(true);
    expect(canViewCommunityPostAuthor(community, memberPost, "user-3", blocks)).toBe(false);
    expect(canViewCommunityPostAuthor(community, ownerPost, "user-3", blocks)).toBe(false);
  });

  it("lets a blocked moderator and member see each other's posts only inside the community", () => {
    const blocks = new Set(["user-2:user-3"]);

    expect(isCommunityOwnerBlocked(community, "user-3", blocks)).toBe(false);
    expect(
      isCommunityVisibleInDirectory(community, "user-3", new Set(["comm-test"]), blocks)
    ).toBe(true);

    // The member still sees the moderator's posts in the community.
    expect(canViewCommunityPostAuthor(community, moderatorPost, "user-3", blocks)).toBe(true);
    // The moderator still sees the member's posts in the community for moderation.
    expect(canViewCommunityPostAuthor(community, memberPost, "user-2", blocks)).toBe(true);

    // Outside the community, the block still hides both people's posts.
    expect(isPostFromBlockedUser(moderatorPost, "user-3", blocks)).toBe(true);
    expect(isPostFromBlockedUser(memberPost, "user-2", blocks)).toBe(true);
  });

  it("keeps hiding regular member posts in the community when those members block each other", () => {
    const blocks = new Set(["user-3:user-4"]);

    expect(
      canViewCommunityPostAuthor(community, otherMemberPost, "user-3", blocks)
    ).toBe(false);
    expect(canViewCommunityPostAuthor(community, memberPost, "user-4", blocks)).toBe(false);
    expect(
      canViewCommunityPostAuthor(community, moderatorPost, "user-3", blocks)
    ).toBe(true);
  });

  it("removes moderator access and keeps the admin's view when the admin blocks a moderator", () => {
    const blocks = new Set(["user-1:user-2"]);

    expect(isCommunityOwnerBlocked(community, "user-2", blocks)).toBe(true);
    expect(
      isCommunityVisibleInDirectory(community, "user-2", new Set(["comm-test"]), blocks)
    ).toBe(false);
    expect(
      canViewCommunityPostAuthor(community, moderatorPost, "user-2", blocks)
    ).toBe(false);
    expect(
      canViewCommunityPostAuthor(community, moderatorPost, "user-1", blocks)
    ).toBe(true);
  });

  it("keeps a moderator's post in the community while outside block rules still hide it", () => {
    const blocks = new Set(["user-2:user-3"]);

    expect(
      canViewCommunityPostAuthor(community, moderatorPost, memberViewer.id, blocks)
    ).toBe(true);
    expect(
      canViewCommunityPostAuthor(community, memberPost, moderatorViewer.id, blocks)
    ).toBe(true);
    // Following hides these posts through the normal block filter, which is
    // covered in following-feed.test.ts.
    expect(isPostFromBlockedUser(moderatorPost, memberViewer.id, blocks)).toBe(true);
    expect(isPostFromBlockedUser(memberPost, moderatorViewer.id, blocks)).toBe(true);
  });
});
