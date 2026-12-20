import type { VerificationSealVariant } from "@/components/verified-seal";
import type { AuthSession } from "./auth-session";
import { demoUsers } from "./demo-data";
import { demoPeople } from "./demo-people";
import { parsePostTags } from "./post-tag-suggestions";

export const MAIL_STATE_STORAGE_KEY = "nativ-demo-mail-state";
export const MAIL_SUBJECT_MAX_LENGTH = 100;
export const MAIL_BODY_MAX_LENGTH = 4000;
export const MAIL_MAX_IMAGES = 4;
export const MAIL_IMAGE_MAX_DATA_URL_LENGTH = 350_000;

const MAX_STORED_MESSAGES = 2000;
const MAX_STORED_ACCOUNTS = 500;
const MAX_READ_IDS = 5000;
const MAX_ID_LENGTH = 120;
const MAX_EXCERPT_LENGTH = 96;
const unsafeKeys = new Set(["__proto__", "constructor", "prototype"]);

export type MailFolder = "inbox" | "sent";

export type MailAccount = {
  id: string;
  username: string;
  email?: string;
  displayName: string;
  avatar: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
};

export type MailImage = {
  url: string;
  alt?: string;
};

export type MailMessage = {
  id: string;
  threadId: string;
  subject: string;
  body: string;
  fromId: string;
  toId: string;
  sentAt: string;
  images?: MailImage[];
  tags?: string[];
  /** Seed letters that their recipient already opened carry this stamp. */
  readAt?: string;
};

export type MailThread = {
  id: string;
  subject: string;
  messages: MailMessage[];
  latestMessage: MailMessage;
  correspondents: MailAccount[];
  hasInbox: boolean;
  hasSent: boolean;
  unreadCount: number;
};

export type Mailbox = {
  threads: MailThread[];
  inbox: MailThread[];
  sent: MailThread[];
  unreadCount: number;
};

export type MailState = {
  messages: MailMessage[];
  reads: Record<string, string[]>;
  accounts: MailAccount[];
};

export type MailDraft = {
  toId: string;
  subject: string;
  body: string;
  images?: readonly MailImage[];
  tags?: readonly string[];
};

export type MailDraftErrors = {
  toId?: string;
  subject?: string;
  body?: string;
};

type MailStateSnapshot = MailState & { version: 1 };

export const seedMailAccounts: readonly MailAccount[] = demoUsers.map((user) => ({
  id: user.id,
  username: user.username,
  displayName: user.displayName,
  avatar: user.avatar,
  verified: user.verified,
  verificationType: "verificationType" in user ? user.verificationType : undefined
}));

const seedMailMessages: readonly MailMessage[] = [
  // Community guidelines draft: Maya H. and Calvin M.
  {
    id: "seed-mail-guidelines-1",
    threadId: "seed-thread-guidelines",
    subject: "Community guidelines draft",
    fromId: "user-3",
    toId: "user-1",
    sentAt: "2026-12-14T09:12:00.000Z",
    readAt: "2026-12-14T10:05:00.000Z",
    body:
      "Calvin,\n\nI finished a first draft of the community guidelines for the new spaces. I kept the rules short so people can read them before they join.\n\nThe first rule is \"Be kind and specific. Disagree with the idea, not the person.\" Does that sound right to you?\n\n— Maya"
  },
  {
    id: "seed-mail-guidelines-2",
    threadId: "seed-thread-guidelines",
    subject: "Community guidelines draft",
    fromId: "user-1",
    toId: "user-3",
    sentAt: "2026-12-14T11:40:00.000Z",
    readAt: "2026-12-14T12:15:00.000Z",
    body:
      "Maya,\n\nThanks. I read it on my lunch walk. The part about assuming good intent is strong, and I like that it asks people to explain why they disagree.\n\nOne gap: we should say what happens when someone breaks a rule. A short note about moderators stepping in would help.\n\n— Calvin"
  },
  {
    id: "seed-mail-guidelines-3",
    threadId: "seed-thread-guidelines",
    subject: "Community guidelines draft",
    fromId: "user-3",
    toId: "user-1",
    sentAt: "2026-12-15T08:25:00.000Z",
    readAt: "2026-12-15T09:02:00.000Z",
    body:
      "Good call on separating the rules from the welcome note. I moved the part about moderators to its own paragraph and added a line that people can ask for a second look.\n\nI left the photo credit rule out for now. That one needs more thought."
  },
  {
    id: "seed-mail-guidelines-4",
    threadId: "seed-thread-guidelines",
    subject: "Community guidelines draft",
    fromId: "user-1",
    toId: "user-3",
    sentAt: "2026-12-16T17:10:00.000Z",
    readAt: "2026-12-16T18:00:00.000Z",
    body:
      "I added a short paragraph about photos and credit. It says to ask before sharing someone else's photo and to name the person who took it.\n\nI also changed \"no spam\" to \"no promotion without context\" so makers can still share their work."
  },
  {
    id: "seed-mail-guidelines-5",
    threadId: "seed-thread-guidelines",
    subject: "Community guidelines draft",
    fromId: "user-3",
    toId: "user-1",
    sentAt: "2026-12-17T13:20:00.000Z",
    readAt: "2026-12-17T13:45:00.000Z",
    body:
      "That fixes the gap I was worried about. I read the whole draft again this morning and it sounds calm without sounding soft.\n\nIf you are happy with it, I will post it in the community tomorrow."
  },
  {
    id: "seed-mail-guidelines-6",
    threadId: "seed-thread-guidelines",
    subject: "Community guidelines draft",
    fromId: "user-3",
    toId: "user-1",
    sentAt: "2026-12-18T19:40:00.000Z",
    body:
      "One more thought before Friday. Should the welcome post point people to the rules first, or to the introduction thread?\n\nI lean toward the rules, then a short hello. Let me know what you think."
  },

  // Notes from the old market: Field Notes and Calvin M. (nine letters).
  {
    id: "seed-mail-market-1",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-4",
    toId: "user-1",
    sentAt: "2026-12-08T16:05:00.000Z",
    readAt: "2026-12-08T17:10:00.000Z",
    body:
      "Calvin,\n\nI went back to the old market early this morning with the small camera. The light comes through the east arcade around seven, right when the stalls are still setting up.\n\nI have a roll of black and white frames that I think you will like."
  },
  {
    id: "seed-mail-market-2",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-1",
    toId: "user-4",
    sentAt: "2026-12-08T18:20:00.000Z",
    readAt: "2026-12-09T08:15:00.000Z",
    body:
      "Field Notes,\n\nThat sounds like the right hour. Last time I went at nine and the market was already crowded.\n\nDid you ask the vendors before taking close photos? I want to be careful about faces."
  },
  {
    id: "seed-mail-market-3",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-4",
    toId: "user-1",
    sentAt: "2026-12-09T09:30:00.000Z",
    readAt: "2026-12-09T10:05:00.000Z",
    body:
      "I asked each person first. Most said yes once I explained it was for a small photo essay, and two asked me not to take their picture. I kept their stalls in the background only.\n\nI wrote down names and a short note for each frame."
  },
  {
    id: "seed-mail-market-4",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-1",
    toId: "user-4",
    sentAt: "2026-12-10T08:45:00.000Z",
    readAt: "2026-12-10T09:20:00.000Z",
    body:
      "That is the right way to do it. I like the idea of pairing each portrait with a sentence from the conversation.\n\nHow many frames do you plan to show?"
  },
  {
    id: "seed-mail-market-5",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-4",
    toId: "user-1",
    sentAt: "2026-12-10T15:10:00.000Z",
    readAt: "2026-12-10T16:00:00.000Z",
    body:
      "Six, I think. Any more and the essay starts to feel like a catalog. I want one wide shot of the arcade, three portraits, and two close details of the bread and the scales."
  },
  {
    id: "seed-mail-market-6",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-1",
    toId: "user-4",
    sentAt: "2026-12-11T19:25:00.000Z",
    readAt: "2026-12-12T08:40:00.000Z",
    body:
      "Six is a good number. The scales would make a strong closer.\n\nDo you want to run the layout past me before you post it? I can look on Thursday evening."
  },
  {
    id: "seed-mail-market-7",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-4",
    toId: "user-1",
    sentAt: "2026-12-12T10:15:00.000Z",
    readAt: "2026-12-12T11:00:00.000Z",
    body:
      "Yes, please. I will send a rough order of the six frames and the captions.\n\nI am still stuck on the title. \"Notes from the old market\" feels plain, but plain may be right for this one."
  },
  {
    id: "seed-mail-market-8",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-1",
    toId: "user-4",
    sentAt: "2026-12-13T14:00:00.000Z",
    readAt: "2026-12-14T09:05:00.000Z",
    body:
      "Plain is right. The photos will carry the feeling. Keep the title and let the first frame set the scene.\n\nI would also add the date of the visit under the title so people know it is a day, not a general piece about markets."
  },
  {
    id: "seed-mail-market-9",
    threadId: "seed-thread-market",
    subject: "Notes from the old market",
    fromId: "user-4",
    toId: "user-1",
    sentAt: "2026-12-15T09:50:00.000Z",
    body:
      "I added the date and a short note that the vendors gave permission. I also tightened the second caption so it does not give away the ending.\n\nI will post it tomorrow morning unless I hear otherwise."
  },

  // Photo walk on Saturday: Studio North and Calvin M.
  {
    id: "seed-mail-photowalk-1",
    threadId: "seed-thread-photowalk",
    subject: "Photo walk on Saturday",
    fromId: "user-5",
    toId: "user-1",
    sentAt: "2026-12-15T10:00:00.000Z",
    readAt: "2026-12-15T10:20:00.000Z",
    body:
      "Calvin,\n\nWe are doing a slow photo walk by the river on Saturday morning. No theme, no competition. Bring one camera and a warm coat.\n\nWould you like to join?"
  },
  {
    id: "seed-mail-photowalk-2",
    threadId: "seed-thread-photowalk",
    subject: "Photo walk on Saturday",
    fromId: "user-1",
    toId: "user-5",
    sentAt: "2026-12-15T10:35:00.000Z",
    readAt: "2026-12-15T10:50:00.000Z",
    body: "I would like that. What time are you starting, and where should we meet?"
  },
  {
    id: "seed-mail-photowalk-3",
    threadId: "seed-thread-photowalk",
    subject: "Photo walk on Saturday",
    fromId: "user-5",
    toId: "user-1",
    sentAt: "2026-12-15T11:05:00.000Z",
    readAt: "2026-12-15T11:20:00.000Z",
    body:
      "Meet at the north gate of the park at eight. We will walk down to the footbridge, then loop back through the row of plane trees.\n\nIt should take about two hours, with a stop for coffee halfway."
  },
  {
    id: "seed-mail-photowalk-4",
    threadId: "seed-thread-photowalk",
    subject: "Photo walk on Saturday",
    fromId: "user-5",
    toId: "user-1",
    sentAt: "2026-12-16T09:10:00.000Z",
    readAt: "2026-12-16T09:30:00.000Z",
    body:
      "Small change: the coffee cart by the footbridge is closed this week, so we will stop at the bakery on Mill Street instead.\n\nThe path is still the same."
  },
  {
    id: "seed-mail-photowalk-5",
    threadId: "seed-thread-photowalk",
    subject: "Photo walk on Saturday",
    fromId: "user-1",
    toId: "user-5",
    sentAt: "2026-12-16T09:45:00.000Z",
    body: "Mill Street works for me. I will bring a spare roll of film in case anyone runs out.\n\nSee you at the north gate at eight."
  },

  // Morning hike route: Dragonfire and Calvin M.
  {
    id: "seed-mail-routing-1",
    threadId: "seed-thread-routing",
    subject: "Morning hike route",
    fromId: "user-2",
    toId: "user-1",
    sentAt: "2026-12-12T08:10:00.000Z",
    readAt: "2026-12-12T08:45:00.000Z",
    body:
      "Hey Calvin,\n\nI am planning a morning hike for Sunday. I remember you know the ridge trail better than I do.\n\nIs the loop from the east car park still open?"
  },
  {
    id: "seed-mail-routing-2",
    threadId: "seed-thread-routing",
    subject: "Morning hike route",
    fromId: "user-1",
    toId: "user-2",
    sentAt: "2026-12-12T09:20:00.000Z",
    readAt: "2026-12-12T10:00:00.000Z",
    body:
      "The east loop is open. The lower path had some rain damage last month, but it is dry now.\n\nGo up by the fire road and come back along the ridge. That way the steep part is at the start."
  },
  {
    id: "seed-mail-routing-3",
    threadId: "seed-thread-routing",
    subject: "Morning hike route",
    fromId: "user-2",
    toId: "user-1",
    sentAt: "2026-12-13T11:15:00.000Z",
    readAt: "2026-12-13T12:00:00.000Z",
    body: "That sounds better than my plan. How long should I allow for the whole loop? I want to be back before noon."
  },
  {
    id: "seed-mail-routing-4",
    threadId: "seed-thread-routing",
    subject: "Morning hike route",
    fromId: "user-1",
    toId: "user-2",
    sentAt: "2026-12-13T12:30:00.000Z",
    body:
      "Allow three hours with a short stop at the top. If you leave at seven, you will be back with time to spare.\n\nTake the left fork at the burned tree. The right fork looks easier on the map, but it ends at a locked gate."
  },

  // Print shop quote: Field Notes and Studio North.
  {
    id: "seed-mail-printshop-1",
    threadId: "seed-thread-printshop",
    subject: "Print shop quote",
    fromId: "user-4",
    toId: "user-5",
    sentAt: "2026-12-16T11:00:00.000Z",
    readAt: "2026-12-16T11:30:00.000Z",
    body:
      "Studio North,\n\nI am putting together a small photo essay and I want a short print run. Six black and white images, A4, on a warm matte paper.\n\nDo you have room for a run of fifty before the end of the month?"
  },
  {
    id: "seed-mail-printshop-2",
    threadId: "seed-thread-printshop",
    subject: "Print shop quote",
    fromId: "user-5",
    toId: "user-4",
    sentAt: "2026-12-16T14:20:00.000Z",
    readAt: "2026-12-16T15:00:00.000Z",
    body:
      "We do. A run of fifty A4 prints would take about four working days after we check the files.\n\nSend the images as greyscale TIFFs or high-quality JPEGs, and tell us if you want a white border."
  },
  {
    id: "seed-mail-printshop-3",
    threadId: "seed-thread-printshop",
    subject: "Print shop quote",
    fromId: "user-4",
    toId: "user-5",
    sentAt: "2026-12-17T09:15:00.000Z",
    readAt: "2026-12-17T09:40:00.000Z",
    body:
      "I will send the files tonight. A narrow white border would suit them, about the width of a thumb.\n\nCould you also send a quote before you start printing?"
  },
  {
    id: "seed-mail-printshop-4",
    threadId: "seed-thread-printshop",
    subject: "Print shop quote",
    fromId: "user-5",
    toId: "user-4",
    sentAt: "2026-12-17T16:05:00.000Z",
    body:
      "Of course. The quote comes to $140 for the fifty prints, paper and border included. We can have them ready by Thursday if the files arrive tonight.\n\nReply here and we will book the slot."
  },

  // Neighborhood tool demo: Maya H. and Horizon Labs.
  {
    id: "seed-mail-welcome-1",
    threadId: "seed-thread-welcome",
    subject: "Neighborhood tool demo",
    fromId: "user-3",
    toId: "user-6",
    sentAt: "2026-12-17T10:00:00.000Z",
    readAt: "2026-12-17T10:30:00.000Z",
    body:
      "Hello Horizon Labs,\n\nI help run a small neighborhood group and we are looking for a simple way to share meeting notes without another group chat.\n\nA friend mentioned that you make open tools for small groups. Could you tell me more about what you offer?"
  },
  {
    id: "seed-mail-welcome-2",
    threadId: "seed-thread-welcome",
    subject: "Neighborhood tool demo",
    fromId: "user-6",
    toId: "user-3",
    sentAt: "2026-12-17T15:20:00.000Z",
    readAt: "2026-12-17T16:00:00.000Z",
    body:
      "Hi Maya,\n\nThanks for reaching out. Our main tool is a shared notice board for neighborhoods. You can post notes, keep a small calendar, and let people subscribe by email.\n\nIt runs without ads and you can export your data at any time."
  },
  {
    id: "seed-mail-welcome-3",
    threadId: "seed-thread-welcome",
    subject: "Neighborhood tool demo",
    fromId: "user-6",
    toId: "user-3",
    sentAt: "2026-12-18T09:15:00.000Z",
    body:
      "One more thing. We can set up a short demo for your group next week and help you move your first notes over.\n\nWould Tuesday or Thursday afternoon work better for you?"
  }
];

export function createEmptyMailState(): MailState {
  return { messages: [], reads: {}, accounts: [] };
}

export function getSeedMailMessages(): readonly MailMessage[] {
  return seedMailMessages;
}

export function normalizeMailSubject(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeMailBody(value: string) {
  return value.replace(/\r\n?/g, "\n").trim();
}

export function getMailExcerpt(value: string, maxLength = MAX_EXCERPT_LENGTH) {
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) {
    return "";
  }
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export function formatMailUnreadCount(count: number) {
  const safeCount = Math.max(0, Math.floor(count));
  return safeCount > 99 ? "99+" : String(safeCount);
}

function isValidMailImageUrl(url: string) {
  return (
    url.length > 0 &&
    url.length <= MAIL_IMAGE_MAX_DATA_URL_LENGTH &&
    /^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/i.test(url)
  );
}

/** Keeps only valid attached images in the stored shape, up to the four-image cap. */
export function normalizeMailImages(images: readonly MailImage[] | undefined): MailImage[] {
  if (!Array.isArray(images)) {
    return [];
  }

  const normalized: MailImage[] = [];
  for (const image of images) {
    if (normalized.length >= MAIL_MAX_IMAGES) {
      break;
    }
    if (!image || typeof image.url !== "string") {
      continue;
    }
    const url = image.url.trim();
    if (!isValidMailImageUrl(url)) {
      continue;
    }
    const next: MailImage = { url };
    const alt =
      typeof image.alt === "string"
        ? normalizeMailSubject(image.alt).slice(0, 200)
        : "";
    if (alt) {
      next.alt = alt;
    }
    normalized.push(next);
  }
  return normalized;
}

export function normalizeMailTags(tags: readonly string[] | undefined): string[] {
  if (!Array.isArray(tags)) {
    return [];
  }
  return parsePostTags(tags.join(","));
}

function parseMailTags(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return parsePostTags(
    value.filter((entry): entry is string => typeof entry === "string").join(",")
  );
}

export function getMailImagesError(
  images: readonly MailImage[] | undefined
): string | null {
  if (!images || images.length === 0) {
    return null;
  }
  if (images.length > MAIL_MAX_IMAGES) {
    return `You can add up to ${MAIL_MAX_IMAGES} images.`;
  }
  if (normalizeMailImages(images).length !== images.length) {
    return "One of those images could not be attached.";
  }
  return null;
}

/** Every account the app knows by id: mail accounts plus the demo people catalog. */
export function getKnownMailAccounts(
  accounts: readonly MailAccount[]
): MailAccount[] {
  const known = [...accounts];
  const seen = new Set(accounts.map((account) => account.id));

  for (const person of demoPeople) {
    if (seen.has(person.userId)) {
      continue;
    }
    seen.add(person.userId);
    const account: MailAccount = {
      id: person.userId,
      username: person.username,
      displayName: person.displayName,
      avatar: person.avatar,
      verified: Boolean(person.verified)
    };
    if (person.verified && person.verificationType) {
      account.verificationType = person.verificationType;
    }
    known.push(account);
  }

  return known;
}

/** People the viewer follows, with names and usernames ready for the To search. */
export function getFollowedMailRecipients({
  viewerId,
  followedUserIds,
  accounts
}: {
  viewerId: string;
  followedUserIds: ReadonlySet<string> | readonly string[];
  accounts: readonly MailAccount[];
}): MailAccount[] {
  const knownById = new Map(
    getKnownMailAccounts(accounts).map((account) => [account.id, account])
  );
  const seen = new Set<string>();
  const followedRecipients: MailAccount[] = [];

  for (const rawId of Array.from(followedUserIds)) {
    const id = rawId.trim();
    if (!id || id === viewerId || seen.has(id)) {
      continue;
    }
    seen.add(id);

    const account = knownById.get(id);
    if (account) {
      followedRecipients.push(account);
    }
  }

  return followedRecipients.sort(
    (left, right) =>
      left.displayName.localeCompare(right.displayName, "en", {
        sensitivity: "base"
      }) || left.id.localeCompare(right.id)
  );
}

/** Filters followed recipients by display name or username, ignoring a leading @. */
export function filterMailRecipients(
  recipients: readonly MailAccount[],
  query: string
): MailAccount[] {
  const needle = query.trim().replace(/^@+/, "").toLowerCase();
  if (!needle) {
    return [...recipients];
  }

  return recipients.filter(
    (account) =>
      account.displayName.toLowerCase().includes(needle) ||
      account.username.toLowerCase().includes(needle)
  );
}

export function getMailReplyError(
  body: string,
  images: readonly MailImage[] = []
): string | null {
  const imagesError = getMailImagesError(images);
  if (imagesError) {
    return imagesError;
  }
  const normalized = normalizeMailBody(body);
  if (!normalized && images.length === 0) {
    return "Write a reply before you send it.";
  }
  if (normalized.length > MAIL_BODY_MAX_LENGTH) {
    return `Use ${MAIL_BODY_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateMailDraft(
  draft: MailDraft,
  options: { viewerId: string; recipientIds: readonly string[] }
): MailDraftErrors {
  const errors: MailDraftErrors = {};
  const toId = draft.toId.trim();

  if (!toId) {
    errors.toId = "Choose who this mail is for.";
  } else if (toId === options.viewerId) {
    errors.toId = "You cannot send mail to yourself.";
  } else if (!options.recipientIds.includes(toId)) {
    errors.toId = "Choose a member from the list.";
  }

  const subject = normalizeMailSubject(draft.subject);
  if (!subject) {
    errors.subject = "Enter a subject.";
  } else if (subject.length > MAIL_SUBJECT_MAX_LENGTH) {
    errors.subject = `Use ${MAIL_SUBJECT_MAX_LENGTH} characters or fewer.`;
  }

  const images = normalizeMailImages(draft.images);
  const imagesError = getMailImagesError(draft.images);
  const body = normalizeMailBody(draft.body);
  if (imagesError) {
    errors.body = imagesError;
  } else if (!body && images.length === 0) {
    errors.body = "Write a message.";
  } else if (body.length > MAIL_BODY_MAX_LENGTH) {
    errors.body = `Use ${MAIL_BODY_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

export function createFallbackMailAccount(id: string): MailAccount {
  return {
    id,
    username: "member",
    displayName: "Nativ member",
    avatar: "NA",
    verified: false
  };
}

export function createMailAccountFromUser(
  user: Pick<
    AuthSession,
    "id" | "username" | "email" | "displayName" | "avatar" | "verified" | "verificationType"
  >,
  displayName = user.displayName
): MailAccount {
  const publicName =
    normalizeMailSubject(displayName) ||
    normalizeMailSubject(user.displayName) ||
    normalizeMailSubject(user.username) ||
    "Nativ member";
  const email = user.email.trim().toLowerCase();
  const account: MailAccount = {
    id: user.id,
    username: user.username,
    displayName: publicName,
    avatar: user.avatar.trim() || "NA",
    verified: Boolean(user.verified)
  };

  if (email) {
    account.email = email;
  }
  if (user.verified && user.verificationType) {
    account.verificationType = user.verificationType;
  }

  return account;
}

function areMailAccountsEqual(left: MailAccount, right: MailAccount) {
  return (
    left.id === right.id &&
    left.username === right.username &&
    left.email === right.email &&
    left.displayName === right.displayName &&
    left.avatar === right.avatar &&
    Boolean(left.verified) === Boolean(right.verified) &&
    left.verificationType === right.verificationType
  );
}

export function registerMailAccount(
  accounts: MailAccount[],
  account: MailAccount
): MailAccount[] {
  const normalized: MailAccount = {
    id: account.id.trim(),
    username: account.username.trim(),
    displayName: normalizeMailSubject(account.displayName),
    avatar: account.avatar.trim() || "NA",
    verified: Boolean(account.verified)
  };
  const email = account.email?.trim().toLowerCase();
  if (email) {
    normalized.email = email;
  }
  if (normalized.verified && account.verificationType) {
    normalized.verificationType = account.verificationType;
  }
  if (!normalized.id || !normalized.username || !normalized.displayName) {
    return accounts;
  }

  const existing = accounts.find((entry) => entry.id === normalized.id);
  if (!existing) {
    return [...accounts, normalized];
  }
  if (areMailAccountsEqual(existing, normalized)) {
    return accounts;
  }

  return accounts.map((entry) => (entry.id === normalized.id ? normalized : entry));
}

export function mergeMailAccounts(storedAccounts: readonly MailAccount[]): MailAccount[] {
  const byId = new Map<string, MailAccount>();
  for (const account of seedMailAccounts) {
    byId.set(account.id, account);
  }

  for (const stored of storedAccounts) {
    const existing = byId.get(stored.id);
    if (!existing) {
      byId.set(stored.id, stored);
      continue;
    }

    const merged: MailAccount = {
      ...existing,
      ...stored,
      verified: stored.verified ?? existing.verified,
      verificationType:
        stored.verificationType ??
        (stored.verified === false ? undefined : existing.verificationType)
    };
    if (!merged.email) {
      delete merged.email;
    }
    if (!merged.verificationType) {
      delete merged.verificationType;
    }
    byId.set(stored.id, merged);
  }

  return [...byId.values()];
}

export function mergeMailMessages(storedMessages: readonly MailMessage[]): MailMessage[] {
  const byId = new Map<string, MailMessage>();
  for (const message of seedMailMessages) {
    byId.set(message.id, message);
  }
  for (const message of storedMessages) {
    byId.set(message.id, message);
  }
  return [...byId.values()];
}

function mailTimestamp(value: string) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

export function sortMailMessages(messages: readonly MailMessage[]): MailMessage[] {
  return [...messages].sort(
    (left, right) =>
      mailTimestamp(left.sentAt) - mailTimestamp(right.sentAt) ||
      left.id.localeCompare(right.id)
  );
}

/** The other person in a two-person thread, taken from the newest letter. */
export function getThreadPartnerId(
  messages: readonly MailMessage[],
  viewerId: string
): string | null {
  const sorted = sortMailMessages(messages);

  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const message = sorted[index];
    if (!message) {
      continue;
    }
    if (message.fromId === viewerId && message.toId !== viewerId) {
      return message.toId;
    }
    if (message.toId === viewerId && message.fromId !== viewerId) {
      return message.fromId;
    }
  }

  return null;
}

export function buildMailbox({
  viewerId,
  messages,
  readIds = [],
  accounts = seedMailAccounts,
  isBlockedUser
}: {
  viewerId: string;
  messages: readonly MailMessage[];
  readIds?: readonly string[];
  accounts?: readonly MailAccount[];
  /** Hides every thread with a blocked person from both folders and counts. */
  isBlockedUser?: (userId: string) => boolean;
}): Mailbox {
  if (!viewerId) {
    return { threads: [], inbox: [], sent: [], unreadCount: 0 };
  }

  const accountsById = new Map(accounts.map((account) => [account.id, account]));
  const read = new Set(readIds);
  const messagesByThread = new Map<string, MailMessage[]>();

  for (const message of messages) {
    if (message.fromId !== viewerId && message.toId !== viewerId) {
      continue;
    }
    if (isBlockedUser?.(message.fromId) || isBlockedUser?.(message.toId)) {
      continue;
    }
    const threadMessages = messagesByThread.get(message.threadId) ?? [];
    threadMessages.push(message);
    messagesByThread.set(message.threadId, threadMessages);
  }

  const threads: MailThread[] = [];
  for (const [threadId, threadMessages] of messagesByThread) {
    const sorted = sortMailMessages(threadMessages);
    const latestMessage = sorted[sorted.length - 1];
    if (!latestMessage) {
      continue;
    }

    const hasInbox = sorted.some((message) => message.toId === viewerId);
    const hasSent = sorted.some((message) => message.fromId === viewerId);
    const otherIds: string[] = [];
    for (const message of sorted) {
      for (const userId of [message.fromId, message.toId]) {
        if (userId !== viewerId && !otherIds.includes(userId)) {
          otherIds.push(userId);
        }
      }
    }

    let unreadCount = 0;
    for (const message of sorted) {
      if (message.toId === viewerId && !message.readAt && !read.has(message.id)) {
        unreadCount += 1;
      }
    }

    threads.push({
      id: threadId,
      subject: sorted[0].subject,
      messages: sorted,
      latestMessage,
      correspondents: otherIds.map(
        (userId) => accountsById.get(userId) ?? createFallbackMailAccount(userId)
      ),
      hasInbox,
      hasSent,
      unreadCount
    });
  }

  threads.sort(
    (left, right) =>
      mailTimestamp(right.latestMessage.sentAt) -
        mailTimestamp(left.latestMessage.sentAt) || left.id.localeCompare(right.id)
  );

  return {
    threads,
    inbox: threads.filter((thread) => thread.hasInbox),
    sent: threads.filter((thread) => thread.hasSent),
    unreadCount: threads.reduce((total, thread) => total + thread.unreadCount, 0)
  };
}

export function markMailIdsRead(
  reads: Record<string, string[]>,
  accountId: string,
  ids: readonly string[]
): Record<string, string[]> {
  if (!accountId || unsafeKeys.has(accountId) || ids.length === 0) {
    return reads;
  }

  const current = reads[accountId] ?? [];
  const seen = new Set(current);
  const added: string[] = [];
  for (const id of ids) {
    if (id && !seen.has(id)) {
      seen.add(id);
      added.push(id);
    }
  }

  if (added.length === 0) {
    return reads;
  }

  return { ...reads, [accountId]: [...current, ...added] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSafeKey(key: string) {
  return key.length > 0 && !unsafeKeys.has(key);
}

function readText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function readTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed && !Number.isNaN(Date.parse(trimmed)) ? trimmed : null;
}

function parseMailAccount(value: unknown): MailAccount | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = readText(value.id, MAX_ID_LENGTH);
  const username = readText(value.username, 60);
  const displayName = readText(value.displayName, 80);
  const avatar = readText(value.avatar, 16);
  if (!id || !username || !displayName || !avatar) {
    return null;
  }

  const account: MailAccount = { id, username, displayName, avatar };
  const email = readText(value.email, 254).toLowerCase();
  if (email) {
    account.email = email;
  }
  if (typeof value.verified === "boolean") {
    account.verified = value.verified;
  }
  if (
    account.verified &&
    (value.verificationType === "founder" ||
      value.verificationType === "standard" ||
      value.verificationType === "creator")
  ) {
    account.verificationType = value.verificationType;
  }

  return account;
}

function parseMailMessage(value: unknown): MailMessage | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = readText(value.id, MAX_ID_LENGTH);
  const threadId = readText(value.threadId, MAX_ID_LENGTH);
  const fromId = readText(value.fromId, MAX_ID_LENGTH);
  const toId = readText(value.toId, MAX_ID_LENGTH);
  const sentAt = readTimestamp(value.sentAt);
  const subject =
    typeof value.subject === "string" ? normalizeMailSubject(value.subject) : "";
  const body = typeof value.body === "string" ? normalizeMailBody(value.body) : "";
  const images = parseMailImages(value.images);
  const tags = parseMailTags(value.tags);

  if (
    !id ||
    !threadId ||
    !fromId ||
    !toId ||
    fromId === toId ||
    !sentAt ||
    !subject ||
    subject.length > MAIL_SUBJECT_MAX_LENGTH ||
    (!body && images.length === 0) ||
    body.length > MAIL_BODY_MAX_LENGTH
  ) {
    return null;
  }

  const message: MailMessage = {
    id,
    threadId,
    subject,
    body,
    fromId,
    toId,
    sentAt
  };
  if (images.length > 0) {
    message.images = images;
  }
  if (tags.length > 0) {
    message.tags = tags;
  }
  const readAt = readTimestamp(value.readAt);
  if (readAt) {
    message.readAt = readAt;
  }

  return message;
}

function parseMailReads(value: unknown): Record<string, string[]> {
  const reads: Record<string, string[]> = {};
  if (!isRecord(value)) {
    return reads;
  }

  for (const [accountId, rawIds] of Object.entries(value)) {
    if (!isSafeKey(accountId) || !Array.isArray(rawIds)) {
      continue;
    }

    const ids: string[] = [];
    const seen = new Set<string>();
    for (const entry of rawIds) {
      const id = readText(entry, MAX_ID_LENGTH);
      if (!id || seen.has(id)) {
        continue;
      }
      seen.add(id);
      ids.push(id);
      if (ids.length >= MAX_READ_IDS) {
        break;
      }
    }

    if (ids.length > 0) {
      reads[accountId] = ids;
    }
  }

  return reads;
}

function parseMailAccounts(value: unknown): MailAccount[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const accounts: MailAccount[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const account = parseMailAccount(entry);
    if (!account || seen.has(account.id)) {
      continue;
    }
    seen.add(account.id);
    accounts.push(account);
    if (accounts.length >= MAX_STORED_ACCOUNTS) {
      break;
    }
  }
  return accounts;
}

function parseMailImages(value: unknown): MailImage[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const images: MailImage[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.url !== "string") {
      continue;
    }
    const normalized = normalizeMailImages([
      {
        url: entry.url,
        alt: typeof entry.alt === "string" ? entry.alt : undefined
      }
    ]);
    if (normalized[0]) {
      images.push(normalized[0]);
    }
    if (images.length >= MAIL_MAX_IMAGES) {
      break;
    }
  }
  return images;
}

function parseMailMessages(value: unknown): MailMessage[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const messages: MailMessage[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const message = parseMailMessage(entry);
    if (!message || seen.has(message.id)) {
      continue;
    }
    seen.add(message.id);
    messages.push(message);
    if (messages.length >= MAX_STORED_MESSAGES) {
      break;
    }
  }
  return messages;
}

/**
 * Reads saved mail and drops malformed entries, so a broken browser store
 * never stops the mailbox from opening.
 */
export function parseMailState(raw: string | null): MailState {
  if (!raw) {
    return createEmptyMailState();
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return createEmptyMailState();
    }

    return {
      messages: parseMailMessages(parsed.messages),
      reads: parseMailReads(parsed.reads),
      accounts: parseMailAccounts(parsed.accounts)
    };
  } catch {
    return createEmptyMailState();
  }
}

export function serializeMailState(state: MailState): string {
  const snapshot: MailStateSnapshot = {
    version: 1,
    messages: state.messages,
    reads: state.reads,
    accounts: state.accounts
  };
  return JSON.stringify(snapshot);
}

export function readStoredMailState(): MailState {
  if (typeof window === "undefined") {
    return createEmptyMailState();
  }

  try {
    return parseMailState(window.localStorage.getItem(MAIL_STATE_STORAGE_KEY));
  } catch {
    return createEmptyMailState();
  }
}

export function writeStoredMailState(state: MailState) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(MAIL_STATE_STORAGE_KEY, serializeMailState(state));
  } catch {
    // Keep the in-memory mailbox when storage is unavailable.
  }
}
