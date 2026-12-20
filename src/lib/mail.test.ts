import { describe, expect, it } from "vitest";
import { buildSession, VERIFIED_DEMO_EMAIL } from "./auth-session";
import {
  MAIL_BODY_MAX_LENGTH,
  MAIL_MAX_IMAGES,
  MAIL_SUBJECT_MAX_LENGTH,
  buildMailbox,
  createEmptyMailState,
  createMailAccountFromUser,
  filterMailRecipients,
  formatMailUnreadCount,
  getFollowedMailRecipients,
  getKnownMailAccounts,
  getMailExcerpt,
  getMailImagesError,
  getMailReplyError,
  getSeedMailMessages,
  getThreadPartnerId,
  markMailIdsRead,
  mergeMailAccounts,
  mergeMailMessages,
  normalizeMailImages,
  normalizeMailTags,
  parseMailState,
  registerMailAccount,
  seedMailAccounts,
  serializeMailState,
  sortMailMessages,
  validateMailDraft,
  type MailAccount,
  type MailImage,
  type MailMessage,
  type MailState
} from "./mail";

const samplePhoto: MailImage = {
  url: "data:image/png;base64,iVBORw0KGgo="
};

function message(overrides: Partial<MailMessage> & Pick<MailMessage, "id" | "fromId" | "toId">): MailMessage {
  return {
    threadId: "thread-1",
    subject: "A subject",
    body: "A letter",
    sentAt: "2026-12-19T10:00:00.000Z",
    ...overrides
  };
}

function reader(id: string, displayName: string): MailAccount {
  return {
    id,
    username: id,
    displayName,
    avatar: displayName.slice(0, 2).toUpperCase(),
    verified: false
  };
}

describe("mail mailbox", () => {
  it("gives the founder seeded inbox and sent threads, including a long thread", () => {
    const mailbox = buildMailbox({
      viewerId: "user-1",
      messages: getSeedMailMessages(),
      accounts: seedMailAccounts
    });

    expect(mailbox.inbox).toHaveLength(4);
    expect(mailbox.sent).toHaveLength(4);
    expect(mailbox.unreadCount).toBe(2);
    expect(mailbox.inbox.every((thread) => thread.unreadCount >= 0)).toBe(true);

    const marketThread = mailbox.inbox.find((thread) => thread.id === "seed-thread-market");
    expect(marketThread?.subject).toBe("Notes from the old market");
    expect(marketThread?.messages).toHaveLength(9);
    expect(marketThread?.messages.map((entry) => entry.id)).toEqual(
      Array.from({ length: 9 }, (_, index) => `seed-mail-market-${index + 1}`)
    );
    expect(marketThread?.correspondents.map((account) => account.id)).toEqual(["user-4"]);
    expect(marketThread?.unreadCount).toBe(1);

    const guidelines = mailbox.inbox.find((thread) => thread.id === "seed-thread-guidelines");
    expect(guidelines?.messages).toHaveLength(6);
    expect(guidelines?.unreadCount).toBe(1);
    expect(guidelines?.messages.at(-1)?.readAt).toBeUndefined();

    // Seed threads are sorted by the newest letter.
    expect(mailbox.inbox.map((thread) => thread.id)).toEqual([
      "seed-thread-guidelines",
      "seed-thread-photowalk",
      "seed-thread-market",
      "seed-thread-routing"
    ]);
  });

  it("gives every seeded account mail and starts a new account with an empty mailbox", () => {
    const messages = getSeedMailMessages();

    expect(seedMailAccounts).toHaveLength(6);
    expect(messages).toHaveLength(31);
    expect(messages.every((entry) => entry.fromId !== entry.toId)).toBe(true);
    expect(
      messages.every(
        (entry) =>
          seedMailAccounts.some((account) => account.id === entry.fromId) &&
          seedMailAccounts.some((account) => account.id === entry.toId)
      )
    ).toBe(true);

    for (const account of seedMailAccounts) {
      const mailbox = buildMailbox({
        viewerId: account.id,
        messages,
        accounts: seedMailAccounts
      });
      expect(mailbox.inbox.length, account.id).toBeGreaterThan(0);
      expect(mailbox.sent.length, account.id).toBeGreaterThan(0);
      expect(mailbox.threads.every((thread) => thread.messages.length >= 3), account.id).toBe(true);
    }

    const maya = buildMailbox({ viewerId: "user-3", messages, accounts: seedMailAccounts });
    expect(maya.unreadCount).toBe(1);
    const studio = buildMailbox({ viewerId: "user-5", messages, accounts: seedMailAccounts });
    expect(studio.unreadCount).toBe(1);

    const tester = buildMailbox({
      viewerId: "demo-tester",
      messages,
      readIds: [],
      accounts: seedMailAccounts
    });
    expect(tester.inbox).toHaveLength(0);
    expect(tester.sent).toHaveLength(0);
    expect(tester.unreadCount).toBe(0);
  });

  it("groups replies into one long thread and counts only the viewer's unread letters", () => {
    const messages: MailMessage[] = [
      message({
        id: "m3",
        threadId: "thread-1",
        fromId: "bob",
        toId: "alice",
        sentAt: "2026-12-19T12:00:00.000Z"
      }),
      message({
        id: "m1",
        threadId: "thread-1",
        fromId: "alice",
        toId: "bob",
        sentAt: "2026-12-19T09:00:00.000Z"
      }),
      message({
        id: "m2",
        threadId: "thread-1",
        fromId: "bob",
        toId: "alice",
        sentAt: "2026-12-19T10:00:00.000Z",
        readAt: "2026-12-19T10:05:00.000Z"
      }),
      message({
        id: "m4",
        threadId: "thread-2",
        fromId: "alice",
        toId: "bob",
        sentAt: "2026-12-19T13:00:00.000Z",
        subject: "Sent only"
      }),
      message({
        id: "m5",
        threadId: "thread-3",
        fromId: "bob",
        toId: "carol",
        sentAt: "2026-12-19T14:00:00.000Z"
      })
    ];
    const accounts = [reader("alice", "Alice"), reader("bob", "Bob"), reader("carol", "Carol")];

    const mailbox = buildMailbox({
      viewerId: "alice",
      messages,
      readIds: [],
      accounts
    });

    expect(mailbox.threads.map((thread) => thread.id)).toEqual(["thread-2", "thread-1"]);
    expect(mailbox.inbox.map((thread) => thread.id)).toEqual(["thread-1"]);
    expect(mailbox.sent.map((thread) => thread.id)).toEqual(["thread-2", "thread-1"]);
    expect(mailbox.unreadCount).toBe(1);

    const longThread = mailbox.inbox[0];
    expect(longThread.messages.map((entry) => entry.id)).toEqual(["m1", "m2", "m3"]);
    expect(longThread.latestMessage.id).toBe("m3");
    expect(longThread.correspondents.map((account) => account.displayName)).toEqual(["Bob"]);
    expect(longThread.hasInbox).toBe(true);
    expect(longThread.hasSent).toBe(true);

    const bobMailbox = buildMailbox({ viewerId: "bob", messages, readIds: [], accounts });
    expect(bobMailbox.unreadCount).toBe(2);
    expect(bobMailbox.inbox.map((thread) => thread.id)).toEqual(["thread-2", "thread-1"]);
    expect(bobMailbox.sent.map((thread) => thread.id)).toEqual(["thread-3", "thread-1"]);
    expect(bobMailbox.threads.find((thread) => thread.id === "thread-1")?.unreadCount).toBe(1);

    // Another account's read ids must not clear Alice's mail.
    const readMailbox = buildMailbox({
      viewerId: "alice",
      messages,
      readIds: ["m2"],
      accounts
    });
    expect(readMailbox.unreadCount).toBe(1);
    const clearedMailbox = buildMailbox({
      viewerId: "alice",
      messages,
      readIds: ["m3"],
      accounts
    });
    expect(clearedMailbox.unreadCount).toBe(0);
  });

  it("hides blocked correspondents from both folders and unread counts", () => {
    const messages = getSeedMailMessages();
    const all = buildMailbox({
      viewerId: "user-1",
      messages,
      accounts: seedMailAccounts
    });
    const blocked = buildMailbox({
      viewerId: "user-1",
      messages,
      accounts: seedMailAccounts,
      isBlockedUser: (userId) => userId === "user-3"
    });

    expect(blocked.inbox).toHaveLength(all.inbox.length - 1);
    expect(blocked.sent).toHaveLength(all.sent.length - 1);
    expect(
      blocked.threads.some((thread) =>
        thread.correspondents.some((account) => account.id === "user-3")
      )
    ).toBe(false);
    expect(all.unreadCount).toBe(2);
    expect(blocked.unreadCount).toBe(1);
  });

  it("keeps a single thread subject from the first letter and falls back for unknown senders", () => {
    const messages: MailMessage[] = [
      message({
        id: "later",
        threadId: "thread-x",
        subject: "Re: Something else",
        fromId: "stranger",
        toId: "alice",
        sentAt: "2026-12-19T11:00:00.000Z"
      }),
      message({
        id: "first",
        threadId: "thread-x",
        subject: "Original subject",
        fromId: "alice",
        toId: "stranger",
        sentAt: "2026-12-19T10:00:00.000Z"
      })
    ];

    const mailbox = buildMailbox({
      viewerId: "alice",
      messages,
      accounts: [reader("alice", "Alice")]
    });

    expect(mailbox.threads[0].subject).toBe("Original subject");
    expect(mailbox.threads[0].correspondents[0]).toMatchObject({
      id: "stranger",
      displayName: "Nativ member",
      avatar: "NA"
    });
  });
});

describe("mail drafts and threading helpers", () => {
  it("validates recipients, self mail, subject, message length, and replies", () => {
    const options = { viewerId: "alice", recipientIds: ["bob", "carol"] };

    expect(validateMailDraft({ toId: "", subject: "  ", body: "\n" }, options)).toEqual({
      toId: "Choose who this mail is for.",
      subject: "Enter a subject.",
      body: "Write a message."
    });
    expect(validateMailDraft({ toId: "alice", subject: "Hi", body: "Hello" }, options)).toEqual({
      toId: "You cannot send mail to yourself."
    });
    expect(validateMailDraft({ toId: "nobody", subject: "Hi", body: "Hello" }, options)).toEqual({
      toId: "Choose a member from the list."
    });
    expect(
      validateMailDraft(
        {
          toId: "bob",
          subject: "x".repeat(MAIL_SUBJECT_MAX_LENGTH + 1),
          body: "y".repeat(MAIL_BODY_MAX_LENGTH + 1)
        },
        options
      )
    ).toEqual({
      subject: `Use ${MAIL_SUBJECT_MAX_LENGTH} characters or fewer.`,
      body: `Use ${MAIL_BODY_MAX_LENGTH} characters or fewer.`
    });
    expect(
      validateMailDraft({ toId: " bob ", subject: "  Hello   there ", body: "  A letter\n\nSecond line  " }, options)
    ).toEqual({});

    expect(getMailReplyError("   ")).toBe("Write a reply before you send it.");
    expect(getMailReplyError("x".repeat(MAIL_BODY_MAX_LENGTH + 1))).toBe(
      `Use ${MAIL_BODY_MAX_LENGTH} characters or fewer.`
    );
    expect(getMailReplyError("A reply")).toBeNull();
  });

  it("finds the other person from the newest letter", () => {
    const thread = [
      message({ id: "1", fromId: "alice", toId: "bob", sentAt: "2026-12-19T09:00:00.000Z" }),
      message({ id: "2", fromId: "bob", toId: "alice", sentAt: "2026-12-19T10:00:00.000Z" })
    ];

    expect(getThreadPartnerId(thread, "alice")).toBe("bob");
    expect(getThreadPartnerId(thread, "bob")).toBe("alice");
    expect(getThreadPartnerId([], "alice")).toBeNull();
    expect(getThreadPartnerId([thread[0]], "carol")).toBeNull();

    const sorted = sortMailMessages([
      message({ id: "b", fromId: "alice", toId: "bob", sentAt: "2026-12-19T10:00:00.000Z" }),
      message({ id: "a", fromId: "alice", toId: "bob", sentAt: "2026-12-19T10:00:00.000Z" }),
      message({ id: "c", fromId: "alice", toId: "bob", sentAt: "2026-12-19T11:00:00.000Z" })
    ]);
    expect(sorted.map((entry) => entry.id)).toEqual(["a", "b", "c"]);
  });

  it("accepts image-only drafts and replies and rejects bad attachments", () => {
    const options = { viewerId: "alice", recipientIds: ["bob"] };

    expect(
      validateMailDraft(
        { toId: "bob", subject: "Photo", body: "   ", images: [samplePhoto] },
        options
      )
    ).toEqual({});
    expect(
      validateMailDraft({ toId: "bob", subject: "Photo", body: "" }, options)
    ).toEqual({ body: "Write a message." });
    expect(getMailReplyError("   ", [samplePhoto])).toBeNull();
    expect(getMailReplyError("   ")).toBe("Write a reply before you send it.");
    expect(
      getMailImagesError(Array.from({ length: MAIL_MAX_IMAGES + 1 }, () => samplePhoto))
    ).toBe(`You can add up to ${MAIL_MAX_IMAGES} images.`);
    expect(getMailImagesError([{ url: "https://example.com/photo.png" }])).toBe(
      "One of those images could not be attached."
    );
    expect(
      getMailReplyError("Hello", [{ url: "https://example.com/photo.png" }])
    ).toBe("One of those images could not be attached.");
    expect(normalizeMailImages([samplePhoto, { url: "javascript:alert(1)" }])).toEqual([
      samplePhoto
    ]);
    expect(normalizeMailTags(["  Photo ", "photo", "#Local Groups"])).toEqual([
      "photo",
      "local-groups"
    ]);
    expect(
      validateMailDraft(
        { toId: "bob", subject: "Photo", body: "Hi", tags: ["photo"] },
        options
      )
    ).toEqual({});
  });

  it("finds followed recipients and filters them by name or username", () => {
    const followed = getFollowedMailRecipients({
      viewerId: "user-1",
      followedUserIds: ["user-3", "user-2", "user-1", "liker-elena", "missing"],
      accounts: seedMailAccounts
    });

    expect(followed.map((account) => account.id)).toEqual([
      "user-2",
      "liker-elena",
      "user-3"
    ]);
    expect(followed.find((account) => account.id === "liker-elena")).toMatchObject({
      username: "elenavidal",
      displayName: "Elena Vidal",
      avatar: "EV",
      verified: true,
      verificationType: "creator"
    });

    const foundersFollows = getFollowedMailRecipients({
      viewerId: "user-1",
      followedUserIds: new Set(["user-2", "user-3"]),
      accounts: seedMailAccounts
    });
    expect(filterMailRecipients(foundersFollows, "").map((account) => account.id)).toEqual([
      "user-2",
      "user-3"
    ]);
    expect(filterMailRecipients(foundersFollows, "  MAYA ").map((account) => account.id)).toEqual([
      "user-3"
    ]);
    expect(
      filterMailRecipients(foundersFollows, "@dragon").map((account) => account.id)
    ).toEqual(["user-2"]);
    expect(
      filterMailRecipients(foundersFollows, "horizon").map((account) => account.id)
    ).toEqual(["user-3"]);
    expect(filterMailRecipients(foundersFollows, "nobody")).toEqual([]);

    const known = getKnownMailAccounts(seedMailAccounts);
    expect(known.length).toBeGreaterThan(seedMailAccounts.length);
    expect(known.find((account) => account.id === "liker-elena")).toMatchObject({
      username: "elenavidal",
      displayName: "Elena Vidal"
    });
  });

  it("formats unread counts and excerpts", () => {
    expect(formatMailUnreadCount(1)).toBe("1");
    expect(formatMailUnreadCount(27)).toBe("27");
    expect(formatMailUnreadCount(100)).toBe("99+");
    expect(formatMailUnreadCount(-2)).toBe("0");

    expect(getMailExcerpt("  One   two\nthree  ")).toBe("One two three");
    const long = "word ".repeat(30);
    const excerpt = getMailExcerpt(long, 20);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(20);
    expect(getMailExcerpt("  ")).toBe("");
  });
});

describe("mail storage and accounts", () => {
  it("mentions only the viewer's read ids and ignores unsafe keys", () => {
    const reads = markMailIdsRead({}, "alice", ["a", "b", "a", ""]);
    expect(reads).toEqual({ alice: ["a", "b"] });
    expect(markMailIdsRead(reads, "alice", ["a", "b"])).toBe(reads);
    expect(markMailIdsRead(reads, "bob", ["a"])).toEqual({
      alice: ["a", "b"],
      bob: ["a"]
    });
    expect(markMailIdsRead(reads, "__proto__", ["x"])).toBe(reads);
    expect(markMailIdsRead(reads, "constructor", ["x"])).toBe(reads);
  });

  it("registers signed-in accounts, keeps profile name changes, and merges seed accounts", () => {
    const founder = buildSession(VERIFIED_DEMO_EMAIL);
    const account = createMailAccountFromUser(founder, "Calvin Mercer");
    expect(account).toMatchObject({
      id: "user-1",
      username: "calvinm",
      email: VERIFIED_DEMO_EMAIL,
      displayName: "Calvin Mercer",
      avatar: "CM",
      verified: true,
      verificationType: "founder"
    });

    const testerSession = buildSession("Tester@Example.com");
    const tester = createMailAccountFromUser(testerSession);
    expect(tester.email).toBe("tester@example.com");
    expect(tester.verified).toBe(false);
    expect(tester.verificationType).toBeUndefined();

    let stored: MailAccount[] = [];
    stored = registerMailAccount(stored, account);
    expect(stored).toEqual([account]);
    expect(registerMailAccount(stored, account)).toBe(stored);

    stored = registerMailAccount(stored, tester);
    expect(stored).toHaveLength(2);
    const renamed = createMailAccountFromUser(testerSession, "Tester Two");
    const renamedStored = registerMailAccount(stored, renamed);
    expect(renamedStored).not.toBe(stored);
    expect(renamedStored.find((entry) => entry.id === tester.id)?.displayName).toBe("Tester Two");

    const unchanged = registerMailAccount(stored, { ...reader("bad", ""), username: "" });
    expect(unchanged).toBe(stored);

    const merged = mergeMailAccounts(stored);
    expect(merged).toHaveLength(seedMailAccounts.length + 1);
    expect(merged.find((entry) => entry.id === "user-1")).toMatchObject({
      displayName: "Calvin Mercer",
      email: VERIFIED_DEMO_EMAIL,
      verified: true,
      verificationType: "founder"
    });
    expect(merged.some((entry) => entry.id === tester.id)).toBe(true);
  });

  it("round-trips saved mail and drops malformed stored data", () => {
    const state: MailState = {
      messages: [
        message({
          id: "mail-1",
          threadId: "thread-1",
          subject: "Saved letter",
          body: "First line\nSecond line",
          fromId: "user-1",
          toId: "demo-tester",
          sentAt: "2026-12-19T10:00:00.000Z",
          images: [{ url: samplePhoto.url, alt: "Shared photo" }],
          tags: ["photo", "local-groups"]
        })
      ],
      reads: { "demo-tester": ["mail-1"] },
      accounts: [reader("demo-tester", "Tester")]
    };

    const serialized = serializeMailState(state);
    expect(JSON.parse(serialized).version).toBe(1);
    expect(parseMailState(serialized)).toEqual(state);

    expect(parseMailState(null)).toEqual(createEmptyMailState());
    expect(parseMailState("not json")).toEqual(createEmptyMailState());
    expect(parseMailState("[]")).toEqual(createEmptyMailState());
    expect(parseMailState("{}")).toEqual(createEmptyMailState());

    const unsafeReads: unknown = JSON.parse(
      '{"__proto__":["bad"],"constructor":["bad"],"u1":["ok","ok","",3],"u2":"nope"}'
    );
    const raw = JSON.stringify({
      version: 1,
      messages: [
        {
          id: "ok",
          threadId: "t",
          subject: "  Kept  ",
          body: "  Body text  ",
          fromId: "u1",
          toId: "u2",
          sentAt: "2026-12-19T10:00:00.000Z"
        },
        { id: "ok", threadId: "t2", subject: "Dup", body: "Dup", fromId: "u1", toId: "u2", sentAt: "2026-12-19T10:00:00.000Z" },
        { id: "self", threadId: "t", subject: "Self", body: "Self", fromId: "u1", toId: "u1", sentAt: "2026-12-19T10:00:00.000Z" },
        { id: "date", threadId: "t", subject: "Date", body: "Date", fromId: "u1", toId: "u2", sentAt: "not a date" },
        { id: "empty", threadId: "t", subject: "Empty", body: "   ", fromId: "u1", toId: "u2", sentAt: "2026-12-19T10:00:00.000Z" },
        { id: "long", threadId: "t", subject: "s".repeat(MAIL_SUBJECT_MAX_LENGTH + 1), body: "Long", fromId: "u1", toId: "u2", sentAt: "2026-12-19T10:00:00.000Z" },
        {
          id: "photo",
          threadId: "t",
          subject: "A photo",
          body: "   ",
          fromId: "u1",
          toId: "u2",
          sentAt: "2026-12-19T10:00:00.000Z",
          images: [
            { url: samplePhoto.url, alt: "  A   photo  " },
            { url: "https://example.com/photo.png" },
            { url: "data:image/gif;base64,AAAA" }
          ],
          tags: ["  Photo ", "photo", 3, "#Local Groups"]
        },
        "nope"
      ],
      reads: unsafeReads,
      accounts: [
        { id: "u1", username: "u1", displayName: "User One", avatar: "U1" },
        { id: "u1", username: "dupe", displayName: "Duplicate", avatar: "D" },
        { id: "u2", username: "u2", displayName: "User Two", avatar: "U2", email: "USER@EXAMPLE.COM", verified: false, verificationType: "creator" },
        { id: "", username: "missing", displayName: "Missing", avatar: "M" }
      ]
    });
    const parsed = parseMailState(raw);
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.messages[0]).toMatchObject({ id: "ok", subject: "Kept", body: "Body text" });
    expect(parsed.messages[1]).toMatchObject({
      id: "photo",
      subject: "A photo",
      body: "",
      images: [
        { url: samplePhoto.url, alt: "A photo" },
        { url: "data:image/gif;base64,AAAA" }
      ],
      tags: ["photo", "local-groups"]
    });
    expect(parsed.reads).toEqual({ u1: ["ok"] });
    expect(Object.prototype.hasOwnProperty.call(parsed.reads, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed.reads, "constructor")).toBe(false);
    expect(parsed.accounts).toEqual([
      { id: "u1", username: "u1", displayName: "User One", avatar: "U1" },
      {
        id: "u2",
        username: "u2",
        displayName: "User Two",
        avatar: "U2",
        email: "user@example.com",
        verified: false
      }
    ]);

    const merged = mergeMailMessages(parsed.messages);
    expect(merged).toHaveLength(getSeedMailMessages().length + 2);
    expect(merged.some((entry) => entry.id === "ok")).toBe(true);
    expect(merged.some((entry) => entry.id === "photo")).toBe(true);
  });
});
