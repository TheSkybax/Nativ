"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { ReactNode } from "react";
import {
  MAIL_STATE_STORAGE_KEY,
  buildMailbox,
  createEmptyMailState,
  createMailAccountFromUser,
  getKnownMailAccounts,
  getMailReplyError,
  getThreadPartnerId,
  markMailIdsRead,
  mergeMailAccounts,
  mergeMailMessages,
  normalizeMailBody,
  normalizeMailImages,
  normalizeMailSubject,
  normalizeMailTags,
  parseMailState,
  readStoredMailState,
  registerMailAccount,
  sortMailMessages,
  validateMailDraft,
  writeStoredMailState,
  type MailAccount,
  type MailDraft,
  type MailDraftErrors,
  type MailImage,
  type MailMessage,
  type MailState,
  type MailThread
} from "@/lib/mail";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { useProfileAppearance } from "./profile-appearance-provider";

type SendMailResult =
  | { ok: true; threadId: string }
  | { ok: false; errors: MailDraftErrors };

type SendReplyResult = { ok: true } | { ok: false; error: string };

type MailContextValue = {
  ready: boolean;
  accountsById: ReadonlyMap<string, MailAccount>;
  recipients: readonly MailAccount[];
  inbox: readonly MailThread[];
  sent: readonly MailThread[];
  unreadCount: number;
  sendMail: (draft: MailDraft) => SendMailResult;
  sendReply: (
    threadId: string,
    body: string,
    images?: readonly MailImage[],
    tags?: readonly string[]
  ) => SendReplyResult;
  markThreadRead: (threadId: string) => void;
};

const MailContext = createContext<MailContextValue | null>(null);

function createMailId(prefix: string) {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

/**
 * Reads the newest saved mailbox before an update, so two tabs do not
 * overwrite each other's letters. Falls back to memory when storage is blocked.
 */
function readLatestStoredState(fallback: MailState): MailState {
  try {
    const raw = window.localStorage.getItem(MAIL_STATE_STORAGE_KEY);
    return raw === null ? fallback : parseMailState(raw);
  } catch {
    return fallback;
  }
}

export function MailProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { isBlocked } = useBlocks();
  const { displayName: profileDisplayName } = useProfileAppearance();
  const viewerId = user?.id ?? null;
  const [state, setState] = useState<MailState>(() => createEmptyMailState());
  const stateRef = useRef(state);
  const [ready, setReady] = useState(false);

  const accountForUser = useMemo(
    () =>
      user ? createMailAccountFromUser(user, profileDisplayName ?? user.displayName) : null,
    [profileDisplayName, user]
  );

  useEffect(() => {
    const stored = readStoredMailState();
    stateRef.current = stored;
    setState(stored);
    setReady(true);

    function handleStorage(event: StorageEvent) {
      if (event.key !== MAIL_STATE_STORAGE_KEY && event.key !== null) {
        return;
      }

      const next = event.key === null ? createEmptyMailState() : parseMailState(event.newValue);
      stateRef.current = next;
      setState(next);
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const applyUpdate = useCallback((update: (current: MailState) => MailState): MailState => {
    const current = readLatestStoredState(stateRef.current);
    const next = update(current);
    stateRef.current = next;

    if (next !== current) {
      writeStoredMailState(next);
      setState(next);
    } else {
      setState((previous) => (previous === current ? previous : current));
    }

    return next;
  }, []);

  // Signed-in accounts join the member directory, so another account can
  // address new mail to them after they visit this browser.
  useEffect(() => {
    if (!ready || !accountForUser) {
      return;
    }

    applyUpdate((current) => {
      const accounts = registerMailAccount(current.accounts, accountForUser);
      return accounts === current.accounts ? current : { ...current, accounts };
    });
  }, [accountForUser, applyUpdate, ready]);

  const mergedAccounts = useMemo(() => {
    const merged = mergeMailAccounts(state.accounts);
    return accountForUser ? registerMailAccount(merged, accountForUser) : merged;
  }, [accountForUser, state.accounts]);

  const accountsById = useMemo(
    () => new Map(mergedAccounts.map((account) => [account.id, account])),
    [mergedAccounts]
  );

  const recipients = useMemo(
    () =>
      mergedAccounts
        .filter((account) => account.id !== viewerId && !isBlocked(account.id))
        .sort(
          (left, right) =>
            left.displayName.localeCompare(right.displayName, "en", {
              sensitivity: "base"
            }) || left.id.localeCompare(right.id)
        ),
    [isBlocked, mergedAccounts, viewerId]
  );

  const mergedMessages = useMemo(
    () => mergeMailMessages(state.messages),
    [state.messages]
  );

  const mailbox = useMemo(() => {
    if (!viewerId) {
      return { inbox: [] as MailThread[], sent: [] as MailThread[], unreadCount: 0 };
    }

    return buildMailbox({
      viewerId,
      messages: mergedMessages,
      readIds: state.reads[viewerId] ?? [],
      accounts: mergedAccounts,
      isBlockedUser: isBlocked
    });
  }, [isBlocked, mergedAccounts, mergedMessages, state.reads, viewerId]);

  const sendMail = useCallback(
    (draft: MailDraft): SendMailResult => {
      if (!user || !accountForUser) {
        return { ok: false, errors: { toId: "Sign in to send mail." } };
      }

      const latest = readLatestStoredState(stateRef.current);
      const latestAccounts = mergeMailAccounts(latest.accounts);
      const knownAccounts = getKnownMailAccounts(latestAccounts);
      const recipientId = draft.toId.trim();
      if (recipientId && isBlocked(recipientId)) {
        return {
          ok: false,
          errors: { toId: "You cannot send mail to this member." }
        };
      }
      const recipientIds = knownAccounts
        .filter((account) => account.id !== user.id && !isBlocked(account.id))
        .map((account) => account.id);
      const errors = validateMailDraft(draft, {
        viewerId: user.id,
        recipientIds
      });
      if (Object.keys(errors).length > 0) {
        return { ok: false, errors };
      }

      const recipientAccount =
        knownAccounts.find((account) => account.id === recipientId) ?? null;
      const message: MailMessage = {
        id: createMailId("mail"),
        threadId: createMailId("thread"),
        subject: normalizeMailSubject(draft.subject),
        body: normalizeMailBody(draft.body),
        fromId: user.id,
        toId: draft.toId.trim(),
        sentAt: new Date().toISOString()
      };
      const draftImages = normalizeMailImages(draft.images);
      if (draftImages.length > 0) {
        message.images = draftImages;
      }
      const draftTags = normalizeMailTags(draft.tags);
      if (draftTags.length > 0) {
        message.tags = draftTags;
      }

      applyUpdate((current) => {
        let accounts = registerMailAccount(current.accounts, accountForUser);
        if (recipientAccount) {
          accounts = registerMailAccount(accounts, recipientAccount);
        }
        return {
          ...current,
          accounts,
          messages: [...current.messages, message]
        };
      });

      return { ok: true, threadId: message.threadId };
    },
    [accountForUser, applyUpdate, isBlocked, user]
  );

  const sendReply = useCallback(
    (
      threadId: string,
      body: string,
      images: readonly MailImage[] = [],
      tags: readonly string[] = []
    ): SendReplyResult => {
      if (!user || !accountForUser) {
        return { ok: false, error: "Sign in to reply." };
      }

      const bodyError = getMailReplyError(body, images);
      if (bodyError) {
        return { ok: false, error: bodyError };
      }

      const latest = readLatestStoredState(stateRef.current);
      const threadMessages = mergeMailMessages(latest.messages).filter(
        (message) =>
          message.threadId === threadId &&
          (message.fromId === user.id || message.toId === user.id)
      );
      const partnerId = getThreadPartnerId(threadMessages, user.id);
      if (!partnerId) {
        return { ok: false, error: "This thread is no longer available." };
      }
      if (isBlocked(partnerId)) {
        return { ok: false, error: "You cannot reply to this member." };
      }

      const subject = sortMailMessages(threadMessages)[0]?.subject ?? "";
      const message: MailMessage = {
        id: createMailId("mail"),
        threadId,
        subject,
        body: normalizeMailBody(body),
        fromId: user.id,
        toId: partnerId,
        sentAt: new Date().toISOString()
      };
      const replyImages = normalizeMailImages(images);
      if (replyImages.length > 0) {
        message.images = replyImages;
      }
      const replyTags = normalizeMailTags(tags);
      if (replyTags.length > 0) {
        message.tags = replyTags;
      }

      applyUpdate((current) => {
        const accounts = registerMailAccount(current.accounts, accountForUser);
        return {
          ...current,
          accounts,
          messages: [...current.messages, message]
        };
      });

      return { ok: true };
    },
    [accountForUser, applyUpdate, isBlocked, user]
  );

  const markThreadRead = useCallback(
    (threadId: string) => {
      if (!viewerId || !threadId) {
        return;
      }

      applyUpdate((current) => {
        const unreadIds = mergeMailMessages(current.messages)
          .filter(
            (message) =>
              message.threadId === threadId &&
              message.toId === viewerId &&
              !message.readAt
          )
          .map((message) => message.id);
        if (unreadIds.length === 0) {
          return current;
        }

        const reads = markMailIdsRead(current.reads, viewerId, unreadIds);
        return reads === current.reads ? current : { ...current, reads };
      });
    },
    [applyUpdate, viewerId]
  );

  const value = useMemo<MailContextValue>(
    () => ({
      ready,
      accountsById,
      recipients,
      inbox: mailbox.inbox,
      sent: mailbox.sent,
      unreadCount: mailbox.unreadCount,
      sendMail,
      sendReply,
      markThreadRead
    }),
    [
      accountsById,
      mailbox.inbox,
      mailbox.sent,
      mailbox.unreadCount,
      markThreadRead,
      ready,
      recipients,
      sendMail,
      sendReply
    ]
  );

  return <MailContext.Provider value={value}>{children}</MailContext.Provider>;
}

export function useMail() {
  const context = useContext(MailContext);
  if (!context) {
    throw new Error("useMail must be used within MailProvider.");
  }
  return context;
}
