import { describe, expect, it } from "vitest";
import { createDemoManagedCommunities } from "./community-admin";
import { demoCommunities, demoCommunityPosts } from "./communities";
import {
  canDeleteCommunityPost,
  canInteractWithCommunityPost,
  canViewCommunityPost,
  canViewCommunityPostInFollowing,
  createCommunityPost,
  getCommunityPostVisibility,
  getCommunityPostVisibilityLabel,
  getCommunityPostingGate,
  getEffectiveCommunityPostVisibility,
  getSeededCommunityFeedPosts,
  toCommunityFeedPost
} from "./community-posts";
import { getPostCommunityId } from "./post-community";

const communities = createDemoManagedCommunities(demoCommunities);
const calm = communities.find((community) => community.id === "comm-1")!;
const verifiedCircle = communities.find((community) => community.id === "comm-2")!;
const makersLab = communities.find((community) => community.id === "comm-3")!;

describe("community posting gates", () => {
  it("requires sign-in first", () => {
    expect(getCommunityPostingGate(calm, null, new Set())).toBe("sign-in");
  });

  it("asks signed-in non-members to join even in an open community", () => {
    expect(
      getCommunityPostingGate(calm, { id: "new-user", verified: false }, new Set())
    ).toBe("join");
    expect(
      getCommunityPostingGate(
        calm,
        { id: "new-user", verified: false },
        new Set(["comm-1"])
      )
    ).toBe("allowed");
  });

  it("asks non-members to join a members-only community", () => {
    expect(
      getCommunityPostingGate(makersLab, { id: "new-user", verified: true }, new Set())
    ).toBe("join");
    expect(
      getCommunityPostingGate(
        makersLab,
        { id: "new-user", verified: true },
        new Set(["comm-3"])
      )
    ).toBe("allowed");
  });

  it("treats staff as community members", () => {
    expect(
      getCommunityPostingGate(
        makersLab,
        { id: "user-5", verified: true },
        new Set()
      )
    ).toBe("allowed");
  });

  it("requires verification for verified-only posting", () => {
    expect(
      getCommunityPostingGate(
        verifiedCircle,
        { id: "new-user", verified: false },
        new Set(["comm-2"])
      )
    ).toBe("verification");
    expect(
      getCommunityPostingGate(
        verifiedCircle,
        { id: "user-1", verified: true },
        new Set()
      )
    ).toBe("join");
    expect(
      getCommunityPostingGate(
        verifiedCircle,
        { id: "user-1", verified: true },
        new Set(["comm-2"])
      )
    ).toBe("allowed");
  });

  it("blocks banned accounts from posting and interacting", () => {
    const bannedCalm = { ...calm, bannedUserIds: ["new-user"] };
    const viewer = { id: "new-user", verified: true };

    expect(getCommunityPostingGate(bannedCalm, viewer, new Set(["comm-1"]))).toBe("banned");
    expect(canInteractWithCommunityPost(bannedCalm, "new-user", new Set(["comm-1"]))).toBe(false);
  });

  it("blocks kicked accounts from posting and joining until the cooldown ends", () => {
    const viewer = { id: "new-user", verified: true };
    const activeKick = {
      ...calm,
      kickedUserIds: ["new-user"],
      kickedUntilByUserId: { "new-user": "2999-01-01T00:00:00.000Z" }
    };
    expect(getCommunityPostingGate(activeKick, viewer, new Set(["comm-1"]))).toBe("kicked");
    expect(getCommunityPostingGate(activeKick, viewer, new Set())).toBe("kicked");

    const expiredKick = {
      ...calm,
      kickedUserIds: ["new-user"],
      kickedUntilByUserId: { "new-user": "2000-01-01T00:00:00.000Z" }
    };
    expect(getCommunityPostingGate(expiredKick, viewer, new Set())).toBe("join");
    expect(getCommunityPostingGate(expiredKick, viewer, new Set(["comm-1"]))).toBe("allowed");
  });

  it("allows post interactions only for community members", () => {
    expect(canInteractWithCommunityPost(calm, "new-user", new Set())).toBe(false);
    expect(canInteractWithCommunityPost(calm, null, new Set(["comm-1"]))).toBe(false);
    expect(
      canInteractWithCommunityPost(calm, "new-user", new Set(["comm-1"]))
    ).toBe(true);
    expect(canInteractWithCommunityPost(calm, "user-1", new Set())).toBe(true);
  });
});

describe("community post distribution", () => {
  const publicPost = {
    communityId: "comm-1",
    visibility: "everyone",
    authorId: "user-1"
  };

  it("hides community posts from banned members in Following", () => {
    const bannedCalm = { ...calm, bannedUserIds: ["new-user"] };
    const outsider = { id: "new-user", verified: false };
    const publicPost = { communityId: "comm-1", visibility: "everyone", authorId: "user-1" };

    expect(
      canViewCommunityPostInFollowing(
        publicPost,
        outsider,
        [bannedCalm],
        new Set(["comm-1"])
      )
    ).toBe(false);
  });

  it("keeps community posts in Following only for members", () => {
    const outsider = { id: "new-user", verified: false };

    expect(
      canViewCommunityPostInFollowing(publicPost, outsider, communities, new Set())
    ).toBe(false);
    expect(
      canViewCommunityPostInFollowing(
        publicPost,
        outsider,
        communities,
        new Set(["comm-1"])
      )
    ).toBe(true);
    expect(
      canViewCommunityPostInFollowing(
        publicPost,
        { id: "user-1", verified: true },
        communities,
        new Set()
      )
    ).toBe(true);
    expect(
      canViewCommunityPostInFollowing(publicPost, null, communities, new Set(["comm-1"]))
    ).toBe(false);
  });

  it("follows a repost chain back to the community", () => {
    const repost = {
      visibility: "everyone",
      originalPost: {
        originalPost: {
          communityId: "comm-3",
          visibility: "everyone",
          authorId: "user-3"
        }
      }
    };

    expect(getPostCommunityId(repost)).toBe("comm-3");
    expect(
      canViewCommunityPostInFollowing(
        repost,
        { id: "new-user", verified: false },
        communities,
        new Set(["comm-3"])
      )
    ).toBe(true);
    expect(
      canViewCommunityPostInFollowing(
        repost,
        { id: "new-user", verified: false },
        communities,
        new Set()
      )
    ).toBe(false);
  });

  it("hides verified communities from unverified viewers", () => {
    const post = {
      communityId: "comm-2",
      visibility: "verified-only",
      authorId: "user-2"
    };

    expect(
      canViewCommunityPostInFollowing(
        post,
        { id: "new-user", verified: false },
        communities,
        new Set(["comm-2"])
      )
    ).toBe(false);
    expect(
      canViewCommunityPostInFollowing(
        post,
        { id: "new-user", verified: true },
        communities,
        new Set(["comm-2"])
      )
    ).toBe(true);
  });

  it("allows signed-out readers to see public community posts on the community page", () => {
    expect(canViewCommunityPost(publicPost, null, communities, new Set())).toBe(true);
    expect(
      canViewCommunityPost(
        { communityId: "comm-2", visibility: "verified-only", authorId: "user-2" },
        null,
        communities,
        new Set()
      )
    ).toBe(false);
  });

  it("hides community posts from banned viewers", () => {
    const bannedCalm = { ...calm, bannedUserIds: ["new-user"] };
    const post = { communityId: "comm-1", visibility: "everyone", authorId: "user-1" };

    expect(
      canViewCommunityPost(
        post,
        { id: "new-user", verified: false },
        [bannedCalm],
        new Set(["comm-1"])
      )
    ).toBe(false);
    expect(
      canViewCommunityPost(
        post,
        { id: "new-user", verified: true },
        [bannedCalm],
        new Set(["comm-1"])
      )
    ).toBe(false);
    expect(
      canViewCommunityPost(
        post,
        { id: "other-user", verified: false },
        [bannedCalm],
        new Set(["comm-1"])
      )
    ).toBe(true);
  });

  it("keeps a private community's posts for its members in Following", () => {
    const privateCommunity = {
      ...calm,
      id: "comm-private",
      visibility: "private" as const
    };
    const post = {
      communityId: "comm-private",
      visibility: "private",
      authorId: "user-1"
    };

    expect(
      canViewCommunityPostInFollowing(
        post,
        { id: "new-user", verified: false },
        [privateCommunity],
        new Set(["comm-private"])
      )
    ).toBe(true);
    expect(
      canViewCommunityPostInFollowing(
        post,
        { id: "new-user", verified: false },
        [privateCommunity],
        new Set()
      )
    ).toBe(false);
  });

  it("maps community visibility to a post audience", () => {
    expect(getCommunityPostVisibility("public")).toBe("everyone");
    expect(getCommunityPostVisibility("restricted")).toBe("verified-only");
    expect(getCommunityPostVisibility("private")).toBe("private");
  });

  it("keeps a stricter post audience inside a public community", () => {
    const post = {
      communityId: "comm-3",
      visibility: "verified-only",
      authorId: "user-3"
    };

    expect(getEffectiveCommunityPostVisibility(post, makersLab)).toBe("verified-only");
    expect(getCommunityPostVisibilityLabel(post, makersLab)).toBe("Verified only");
    expect(
      getCommunityPostVisibilityLabel(
        { ...post, visibility: "verified-followers" },
        makersLab
      )
    ).toBe("Verified AND Following");
    expect(
      canViewCommunityPost(
        post,
        { id: "new-user", verified: false },
        communities,
        new Set(["comm-3"])
      )
    ).toBe(false);
    expect(
      canViewCommunityPost(
        post,
        { id: "new-user", verified: true },
        communities,
        new Set(["comm-3"])
      )
    ).toBe(true);
  });

  it("applies a community's audience to local posts on its page", () => {
    const post = createCommunityPost({
      id: "community-local-verified",
      text: "Hello verified circle",
      createdAt: "2026-12-18T12:00:00Z",
      authorId: "user-1",
      community: verifiedCircle,
      author: {
        displayName: "Calvin M.",
        username: "calvinm",
        verified: true,
        verificationType: "founder",
        avatar: "CM"
      }
    });

    expect(
      canViewCommunityPost(
        post,
        { id: "new-user", verified: false },
        communities,
        new Set(["comm-2"])
      )
    ).toBe(false);
    expect(
      canViewCommunityPost(
        post,
        { id: "new-user", verified: true },
        communities,
        new Set(["comm-2"])
      )
    ).toBe(true);
    expect(getCommunityPostVisibilityLabel(post, verifiedCircle)).toBe("Verified only");
  });

  it("marks seeded community posts with their community and audience", () => {
    const calmPost = toCommunityFeedPost(demoCommunityPosts[0], calm);
    const verifiedPost = toCommunityFeedPost(demoCommunityPosts[0], verifiedCircle);

    expect(calmPost.communityId).toBe("comm-1");
    expect(calmPost.visibility).toBe("everyone");
    expect(calmPost.text).toContain("small routine");
    expect(verifiedPost.visibility).toBe("verified-only");
    expect(getCommunityPostVisibilityLabel(calmPost, calm)).toBe("Everyone");
    expect(getCommunityPostVisibilityLabel(verifiedPost, verifiedCircle)).toBe(
      "Verified only"
    );
  });

  it("includes tagged demo post-3 in the Makers Lab seeded feed with its audience", () => {
    const seeded = getSeededCommunityFeedPosts(communities);
    const taggedPost = seeded.find((post) => post.id === "post-3");

    expect(seeded.map((post) => post.communityId)).toEqual([
      "comm-1",
      "comm-2",
      "comm-3",
      "comm-3"
    ]);
    expect(taggedPost?.communityId).toBe("comm-3");
    expect(taggedPost?.visibility).toBe("verified-only");
    expect(getCommunityPostVisibilityLabel(taggedPost!, makersLab)).toBe(
      "Verified only"
    );
    expect(
      canViewCommunityPostInFollowing(
        taggedPost!,
        { id: "new-user", verified: false },
        communities,
        new Set(["comm-3"])
      )
    ).toBe(false);
    expect(
      canViewCommunityPostInFollowing(
        taggedPost!,
        { id: "new-user", verified: true },
        communities,
        new Set(["comm-3"])
      )
    ).toBe(true);
  });

  it("keeps tags, images, and polls on a community post", () => {
    const poll = {
      options: [
        { id: "poll-option-1", label: "Tiny steps" },
        { id: "poll-option-2", label: "Big steps" }
      ],
      allowMultiple: true
    };
    const images = [
      { url: "data:image/png;base64,AAAA", alt: "Image shared by Calvin M." }
    ];
    const pollPost = createCommunityPost({
      id: "community-local-poll",
      text: "",
      tags: ["makers-lab", "polls"],
      poll,
      images,
      createdAt: "2026-12-18T12:00:00Z",
      community: makersLab,
      authorId: "user-1",
      author: { displayName: "Calvin M.", username: "calvinm", avatar: "CM" }
    });
    const photoPost = createCommunityPost({
      id: "community-local-photo",
      text: "",
      images,
      createdAt: "2026-12-18T12:00:00Z",
      community: makersLab,
      authorId: "user-1",
      author: { displayName: "Calvin M.", username: "calvinm", avatar: "CM" }
    });

    expect(pollPost).toMatchObject({
      text: "",
      tags: ["makers-lab", "polls"],
      poll,
      images,
      contentType: "poll",
      communityId: "comm-3",
      visibility: "everyone"
    });
    expect(photoPost.contentType).toBe("photo");
    expect(photoPost.images).toEqual(images);
    expect(photoPost.tags).toBeUndefined();
  });

  it("lets staff delete member posts, but only the admin can delete staff posts", () => {
    expect(canDeleteCommunityPost(calm, "user-4", "user-4")).toBe(true);
    expect(canDeleteCommunityPost(calm, "user-1", "user-4")).toBe(true);
    expect(canDeleteCommunityPost(calm, "user-1", "user-2")).toBe(true);
    expect(canDeleteCommunityPost(calm, "user-1", "user-1")).toBe(true);

    expect(canDeleteCommunityPost(calm, "user-2", "user-3")).toBe(true);
    expect(canDeleteCommunityPost(calm, "user-2", "user-2")).toBe(true);
    expect(canDeleteCommunityPost(calm, "user-2", "user-1")).toBe(false);
    expect(canDeleteCommunityPost(calm, "user-2", "liker-maya")).toBe(false);

    expect(canDeleteCommunityPost(calm, "user-4", "user-3")).toBe(false);
    expect(canDeleteCommunityPost(calm, null, "user-3")).toBe(false);
  });

  it("builds a local community post with the community audience", () => {
    const post = createCommunityPost({
      id: "community-local-1",
      text: "Hello neighbors",
      createdAt: "2026-12-18T12:00:00Z",
      community: verifiedCircle,
      authorId: "user-1",
      author: {
        displayName: "Calvin M.",
        username: "calvinm",
        verified: true,
        verificationType: "founder",
        avatar: "CM"
      }
    });

    expect(post).toMatchObject({
      id: "community-local-1",
      authorId: "user-1",
      communityId: "comm-2",
      visibility: "verified-only",
      text: "Hello neighbors",
      contentType: "text"
    });
    expect(post.author?.displayName).toBe("Calvin M.");
  });
});
