export type CommunityPostChain = {
  communityId?: string;
  originalPost?: CommunityPostChain;
};

/** Walk repost chains so a repost of a community post stays a community post. */
export function getPostCommunityId(post: CommunityPostChain | null | undefined) {
  let current: CommunityPostChain | null | undefined = post;
  let communityId: string | undefined;

  while (current) {
    if (current.communityId) {
      communityId = current.communityId;
    }
    current = current.originalPost;
  }

  return communityId;
}

/** The root post is authoritative for audience and author checks. */
export function getPostRoot<T extends CommunityPostChain>(post: T): T {
  let root: CommunityPostChain = post;
  while (root.originalPost) {
    root = root.originalPost;
  }
  return root as T;
}
