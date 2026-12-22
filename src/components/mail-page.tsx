"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from "react";
import type { FocusEvent as ReactFocusEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useFollow } from "@/components/follow-provider";
import { ProfileAvatar } from "@/components/profile-avatar";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { VerifiedSeal } from "@/components/verified-seal";
import type { AuthSession } from "@/lib/auth-session";
import { applyFounderGrantToActor } from "@/lib/founder-admin";
import {
  MAIL_SUBJECT_MAX_LENGTH,
  createFallbackMailAccount,
  filterMailRecipients,
  formatMailUnreadCount,
  getFollowedMailRecipients,
  getMailExcerpt,
  getThreadPartnerId,
  type MailAccount,
  type MailDraftErrors,
  type MailFolder,
  type MailImage
} from "@/lib/mail";
import { MailMessageComposer } from "./mail-message-composer";
import { useMail } from "./mail-provider";
import { PostImageViewer } from "./post-image-viewer";
import { useFounderGrantIds } from "./use-founder-grants";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

function formatMailListDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" })
  });
}

function formatMailTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function MailLetterImages({
  images,
  authorName
}: {
  images: readonly MailImage[];
  authorName: string;
}) {
  const multiple = images.length > 1;
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closeViewer = useCallback(() => {
    setViewerIndex(null);
    triggerRef.current?.focus();
  }, []);

  return (
    <>
      <div
        className={`post-image-grid mail-letter-images${multiple ? " is-multi" : ""}`}
      >
        {images.map((image, index) => {
          const alt =
            image.alt ??
            (multiple
              ? `Image ${index + 1} of ${images.length} in a letter from ${authorName}`
              : `Image in a letter from ${authorName}`);
          return (
            <button
              key={`${image.url.slice(-40)}-${index}`}
              className="post-image-button"
              type="button"
              aria-label={`View full size: ${alt}`}
              onClick={(event) => {
                triggerRef.current = event.currentTarget;
                setViewerIndex(index);
              }}
            >
              <img
                className="post-image"
                src={image.url}
                alt={alt}
                loading="lazy"
              />
            </button>
          );
        })}
      </div>
      {viewerIndex !== null ? (
        <PostImageViewer
          images={images}
          initialIndex={viewerIndex}
          onClose={closeViewer}
        />
      ) : null}
    </>
  );
}

/**
 * Mail needs the browser session. The static export shows the signed-out
 * gate first, then opens the mailbox once the saved session is ready.
 */
export function MailSession() {
  const { user, ready } = useAuth();
  const { ready: mailReady } = useMail();
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  );

  if (!hydrated || !ready || !user) {
    return (
      <div className="mail-page">
        <div className="profile-gate">
          <SignInPrompt
            eyebrow="Mail"
            title="Sign in to open your mail"
            description="Mail belongs to your account. Sign in to read your letters and write to other members."
          />
        </div>
      </div>
    );
  }

  if (!mailReady) {
    return (
      <div className="mail-page">
        <section className="panel empty-state mail-loading" role="status">
          Opening your mailbox…
        </section>
      </div>
    );
  }

  return <Mailbox key={user.id} viewer={user} />;
}

function Mailbox({ viewer }: { viewer: AuthSession }) {
  const founderGrantIds = useFounderGrantIds();
  const {
    accountsById,
    recipients,
    inbox,
    sent,
    unreadCount,
    sendMail,
    sendReply,
    markThreadRead
  } = useMail();
  const { followedUserIds } = useFollow();
  const { displayName: profileDisplayName, avatarImage: profileAvatarImage } = useProfileAppearance();
  const [folder, setFolder] = useState<MailFolder>("inbox");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [notice, setNotice] = useState("");
  const [toId, setToId] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [toListOpen, setToListOpen] = useState(false);
  const [toActiveIndex, setToActiveIndex] = useState(0);
  const [subject, setSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeImages, setComposeImages] = useState<MailImage[]>([]);
  const [composeTags, setComposeTags] = useState<string[]>([]);
  const [composeTagInput, setComposeTagInput] = useState("");
  const [composeErrors, setComposeErrors] = useState<MailDraftErrors>({});
  const [replyBody, setReplyBody] = useState("");
  const [replyImages, setReplyImages] = useState<MailImage[]>([]);
  const [replyTags, setReplyTags] = useState<string[]>([]);
  const [replyTagInput, setReplyTagInput] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replyStatus, setReplyStatus] = useState("");

  const toFieldRef = useRef<HTMLInputElement | null>(null);
  const subjectFieldRef = useRef<HTMLInputElement | null>(null);
  const composeBodyRef = useRef<HTMLTextAreaElement | null>(null);
  const replyFieldRef = useRef<HTMLTextAreaElement | null>(null);
  const composeButtonRef = useRef<HTMLButtonElement | null>(null);
  const threadListRef = useRef<HTMLUListElement | null>(null);
  const threadHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const threadNewestRef = useRef<HTMLLIElement | null>(null);
  const scrollToNewestRef = useRef(false);
  const restoreListFocusRef = useRef(false);

  const followedRecipients = useMemo(
    () =>
      getFollowedMailRecipients({
        viewerId: viewer.id,
        followedUserIds,
        accounts: recipients
      }),
    [followedUserIds, recipients, viewer.id]
  );
  const filteredRecipients = useMemo(
    () => filterMailRecipients(followedRecipients, toQuery),
    [followedRecipients, toQuery]
  );
  const selectedRecipient = toId
    ? followedRecipients.find((account) => account.id === toId) ??
      accountsById.get(toId) ??
      null
    : null;
  const activeRecipient = toListOpen
    ? filteredRecipients[toActiveIndex] ?? null
    : null;
  const viewerName = profileDisplayName ?? viewer.displayName;
  const viewerAvatar = (
    viewer.avatar || viewerName.slice(0, 2) || viewer.username.slice(0, 2)
  ).toUpperCase();

  const folderThreads = folder === "inbox" ? inbox : sent;
  const selectedThread =
    folderThreads.find((thread) => thread.id === selectedThreadId) ?? null;
  const newestFirstMessages = selectedThread
    ? [...selectedThread.messages].reverse()
    : [];
  const replyTargetId = selectedThread
    ? getThreadPartnerId(selectedThread.messages, viewer.id)
    : null;
  const replyTargetName =
    (replyTargetId ? accountsById.get(replyTargetId)?.displayName : null) ??
    "this member";
  const correspondentNames =
    selectedThread?.correspondents.map((account) => account.displayName).join(", ") ||
    "another member";

  // Reading a thread marks every letter addressed to the viewer as read.
  useEffect(() => {
    if (!selectedThreadId || composing) {
      return;
    }

    markThreadRead(selectedThreadId);
  }, [composing, markThreadRead, selectedThread?.messages.length, selectedThreadId]);

  // Opening a letter or a blank page brings the reader to the top of the
  // viewport, so a thread opened from low in the list never starts mid-letter.
  function bringReaderIntoView() {
    const panel = toFieldRef.current?.closest(".mail-reader-panel") ??
      threadHeadingRef.current?.closest(".mail-reader-panel");
    if (!panel) {
      return;
    }

    const rect = panel.getBoundingClientRect();
    const smallScreen =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 720px)").matches;
    // On desktop the list and reader share a row, so leave the page alone
    // while the reader is already visible.
    if (smallScreen || rect.top < 0 || rect.top > window.innerHeight - 120) {
      panel.scrollIntoView({ block: "start" });
    }
  }

  useEffect(() => {
    if (composing) {
      openRecipientList();
      toFieldRef.current?.focus({ preventScroll: true });
      bringReaderIntoView();
    }
    // openRecipientList and bringReaderIntoView only read current state and refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composing]);

  useEffect(() => {
    if (selectedThreadId && !composing) {
      threadHeadingRef.current?.focus({ preventScroll: true });
      bringReaderIntoView();
    }
    // bringReaderIntoView only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composing, selectedThreadId]);

  // After a reply is sent, bring the new letter at the top of the thread into view.
  useEffect(() => {
    if (!scrollToNewestRef.current) {
      return;
    }

    scrollToNewestRef.current = false;
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    threadNewestRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest"
    });
  }, [selectedThread?.messages.length]);

  // On small screens the list is hidden while the composer is open. When the
  // composer closes, put focus back on the list instead of losing it.
  useEffect(() => {
    if (composing || !restoreListFocusRef.current) {
      return;
    }

    restoreListFocusRef.current = false;
    const firstThread =
      threadListRef.current?.querySelector<HTMLButtonElement>(".mail-thread-row");
    (firstThread ?? composeButtonRef.current)?.focus();
  }, [composing, folderThreads.length]);

  function resetCompose() {
    setToId("");
    setToQuery("");
    setToListOpen(false);
    setToActiveIndex(0);
    setSubject("");
    setComposeBody("");
    setComposeImages([]);
    setComposeTags([]);
    setComposeTagInput("");
    setComposeErrors({});
  }

  function clearReplyState() {
    setReplyBody("");
    setReplyImages([]);
    setReplyTags([]);
    setReplyTagInput("");
    setReplyError("");
    setReplyStatus("");
  }

  function openRecipientList() {
    const selectedIndex = toId
      ? filteredRecipients.findIndex((account) => account.id === toId)
      : -1;
    setToActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setToListOpen(true);
  }

  function changeRecipientQuery(value: string) {
    setToQuery(value);
    setToActiveIndex(0);
    setToListOpen(true);
    if (toId) {
      setToId("");
    }
    clearComposeError("toId");
  }

  function chooseRecipient(account: MailAccount) {
    setToId(account.id);
    setToQuery("");
    setToActiveIndex(0);
    setToListOpen(false);
    clearComposeError("toId");
    toFieldRef.current?.focus();
  }

  function removeRecipient() {
    setToId("");
    setToQuery("");
    setToActiveIndex(0);
    setToListOpen(true);
    clearComposeError("toId");
    toFieldRef.current?.focus();
  }

  function handleRecipientBlur(event: ReactFocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setToListOpen(false);
    }
  }

  function handleRecipientKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!filteredRecipients.length) {
        setToListOpen(true);
        return;
      }

      event.preventDefault();
      if (!toListOpen) {
        setToListOpen(true);
        const selectedIndex = toId
          ? filteredRecipients.findIndex((account) => account.id === toId)
          : -1;
        setToActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
        return;
      }

      const direction = event.key === "ArrowDown" ? 1 : -1;
      setToActiveIndex((current) => {
        const safeCurrent = Math.min(
          Math.max(current, 0),
          filteredRecipients.length - 1
        );
        return (
          (safeCurrent + direction + filteredRecipients.length) %
          filteredRecipients.length
        );
      });
      return;
    }

    if (event.key === "Enter" && toListOpen) {
      event.preventDefault();
      if (activeRecipient) {
        chooseRecipient(activeRecipient);
      }
      return;
    }

    if (event.key === "Escape" && toListOpen) {
      event.preventDefault();
      setToListOpen(false);
    }
  }

  function clearComposeError(field: keyof MailDraftErrors) {
    setComposeErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function hasComposeDraft() {
    return Boolean(
      toId ||
        toQuery.trim() ||
        subject.trim() ||
        composeBody.trim() ||
        composeImages.length > 0 ||
        composeTags.length > 0 ||
        composeTagInput.trim()
    );
  }

  function confirmDiscardCompose() {
    return !hasComposeDraft() || window.confirm("Discard this unsent letter?");
  }

  function confirmDiscardReply() {
    return (
      (!replyBody.trim() &&
        replyImages.length === 0 &&
        replyTags.length === 0 &&
        !replyTagInput.trim()) ||
      window.confirm("Discard your unsent reply?")
    );
  }

  function openCompose() {
    if (composing) {
      toFieldRef.current?.focus();
      return;
    }

    if (!confirmDiscardReply()) {
      return;
    }

    resetCompose();
    clearReplyState();
    setSelectedThreadId(null);
    setNotice("");
    setComposing(true);
  }

  function cancelCompose() {
    if (!confirmDiscardCompose()) {
      return;
    }

    restoreListFocusRef.current = true;
    setComposing(false);
    resetCompose();
    setNotice("");
  }

  function selectFolder(nextFolder: MailFolder) {
    const nextThreads = nextFolder === "inbox" ? inbox : sent;
    const closesThread = Boolean(
      selectedThreadId &&
        !nextThreads.some((thread) => thread.id === selectedThreadId)
    );
    if (closesThread && !confirmDiscardReply()) {
      return;
    }

    setFolder(nextFolder);
    setNotice("");
    setReplyError("");
    setReplyStatus("");

    if (closesThread) {
      setSelectedThreadId(null);
      clearReplyState();
    }
  }

  function selectThread(threadId: string) {
    if (!composing && selectedThreadId === threadId) {
      return;
    }

    if (composing) {
      if (!confirmDiscardCompose()) {
        return;
      }
      resetCompose();
      setComposing(false);
    } else if (selectedThreadId && !confirmDiscardReply()) {
      return;
    }

    setSelectedThreadId(threadId);
    setNotice("");
    clearReplyState();
  }

  function submitNewMail() {
    const recipient =
      selectedRecipient ??
      accountsById.get(toId) ??
      createFallbackMailAccount(toId);
    const result = sendMail({
      toId,
      subject,
      body: composeBody,
      images: composeImages,
      tags: composeTagInput.trim()
        ? [...composeTags, composeTagInput]
        : composeTags
    });
    if (!result.ok) {
      setComposeErrors(result.errors);
      const firstInvalid = result.errors.toId
        ? toFieldRef.current
        : result.errors.subject
          ? subjectFieldRef.current
          : result.errors.body
            ? composeBodyRef.current
            : null;
      firstInvalid?.focus();
      return;
    }

    const recipientName = recipient.displayName;
    setComposeErrors({});
    resetCompose();
    clearReplyState();
    setComposing(false);
    setFolder("sent");
    setSelectedThreadId(result.threadId);
    setNotice(
      `Mail sent to ${recipientName}${recipientName.endsWith(".") ? "" : "."}`
    );
  }

  function submitReply() {
    if (!selectedThread) {
      return;
    }

    const result = sendReply(
      selectedThread.id,
      replyBody,
      replyImages,
      replyTagInput.trim() ? [...replyTags, replyTagInput] : replyTags
    );
    if (!result.ok) {
      setReplyError(result.error);
      setReplyStatus("");
      replyFieldRef.current?.focus();
      return;
    }

    setReplyBody("");
    setReplyImages([]);
    setReplyTags([]);
    setReplyTagInput("");
    setReplyError("");
    setReplyStatus("Reply sent.");
    scrollToNewestRef.current = true;
  }

  return (
    <div className="mail-page">
      <header className="mail-hero panel">
        <div className="mail-hero-copy">
          <p className="eyebrow">Private correspondence</p>
          <h1>Mail</h1>
        </div>
        <dl className="mail-hero-stats" aria-label="Mailbox summary">
          <div className="mail-hero-stat">
            <dt>Unread</dt>
            <dd>{unreadCount.toLocaleString("en-US")}</dd>
          </div>
          <div className="mail-hero-stat">
            <dt>Inbox threads</dt>
            <dd>{inbox.length.toLocaleString("en-US")}</dd>
          </div>
        </dl>
      </header>

      <div
        className={`mail-layout${composing ? " is-composing" : ""}${selectedThread ? " has-open-thread" : ""}`}
      >
        <section
          className="mail-list-panel panel"
          aria-labelledby="mail-list-heading"
        >
          <div className="mail-list-head">
            <h2 id="mail-list-heading">Mailbox</h2>
            <span className="muted mail-list-count">
              {folderThreads.length}{" "}
              {folderThreads.length === 1 ? "thread" : "threads"}
            </span>
          </div>

          <button
            ref={composeButtonRef}
            className="mail-compose-button"
            type="button"
            onClick={openCompose}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
            </svg>
            New mail
          </button>

          <div className="mail-folders" role="group" aria-label="Folders">
            <button
              className={`mail-folder-button${folder === "inbox" ? " is-active" : ""}`}
              type="button"
              aria-pressed={folder === "inbox"}
              onClick={() => selectFolder("inbox")}
            >
              Inbox
              {unreadCount > 0 ? (
                <span className="mail-folder-count">
                  {formatMailUnreadCount(unreadCount)}
                  <span className="sr-only"> unread</span>
                </span>
              ) : inbox.length > 0 ? (
                <span className="mail-folder-count is-muted">{inbox.length}</span>
              ) : null}
            </button>
            <button
              className={`mail-folder-button${folder === "sent" ? " is-active" : ""}`}
              type="button"
              aria-pressed={folder === "sent"}
              onClick={() => selectFolder("sent")}
            >
              Sent
              {sent.length > 0 ? (
                <span className="mail-folder-count is-muted">{sent.length}</span>
              ) : null}
            </button>
          </div>

          {folderThreads.length > 0 ? (
            <ul
              ref={threadListRef}
              className="mail-thread-list"
              aria-label={folder === "inbox" ? "Inbox threads" : "Sent threads"}
            >
              {folderThreads.map((thread) => {
                const selected =
                  selectedThread?.id === thread.id && !composing;
                const isUnread = thread.unreadCount > 0;
                const names =
                  thread.correspondents
                    .map((account) => account.displayName)
                    .join(", ") || "You";
                const latestImageCount = thread.latestMessage.images?.length ?? 0;
                const snippet =
                  getMailExcerpt(thread.latestMessage.body, 92) ||
                  (latestImageCount
                    ? `${latestImageCount} ${latestImageCount === 1 ? "photo" : "photos"}`
                    : "");
                const lastFromViewer = thread.latestMessage.fromId === viewer.id;
                const letterCount = thread.messages.length;

                return (
                  <li key={thread.id}>
                    <button
                      className={`mail-thread-row${selected ? " is-active" : ""}${isUnread ? " is-unread" : ""}`}
                      type="button"
                      aria-current={selected ? "true" : undefined}
                      onClick={() => selectThread(thread.id)}
                    >
                      <span className="mail-thread-row-top">
                        <span className="mail-thread-correspondent">{names}</span>
                        <time
                          className="mail-thread-date"
                          dateTime={thread.latestMessage.sentAt}
                        >
                          {formatMailListDate(thread.latestMessage.sentAt)}
                        </time>
                      </span>
                      <span className="mail-thread-subject">
                        {isUnread ? (
                          <span className="mail-unread-dot" aria-hidden="true" />
                        ) : null}
                        <span className="mail-thread-subject-text">
                          {thread.subject}
                        </span>
                      </span>
                      <span className="mail-thread-snippet">
                        {lastFromViewer
                          ? snippet
                            ? `You: ${snippet}`
                            : "You"
                          : snippet}
                      </span>
                      <span className="mail-thread-meta">
                        <span>
                          {letterCount} {letterCount === 1 ? "letter" : "letters"}
                        </span>
                        {isUnread ? (
                          <span className="mail-thread-unread">
                            {thread.unreadCount} unread
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mail-list-empty">
              {folder === "inbox"
                ? "Your inbox is empty. New mail from other members will show here."
                : "You have not sent any mail yet. Select New mail to write the first letter."}
            </p>
          )}
        </section>

        <section
          className="mail-reader-panel panel"
          aria-label={
            composing
              ? "New mail"
              : selectedThread
                ? "Open thread"
                : "Mail reader"
          }
        >
          {notice ? (
            <p className="mail-notice" role="status">
              {notice}
            </p>
          ) : null}
          {composing ? (
            <div className="mail-compose">
              <div className="mail-compose-head">
                <div>
                  <p className="eyebrow">New mail</p>
                  <h2 id="mail-compose-heading">Write a letter</h2>
                  <p>
                    Address one member. Your letter waits in their inbox and
                    stays in a single thread with every reply.
                  </p>
                </div>
                <button
                  className="mail-reader-back"
                  type="button"
                  onClick={cancelCompose}
                >
                  ← Back to mail
                </button>
              </div>

              <form
                className="mail-compose-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitNewMail();
                }}
                noValidate
              >
                <div className="mail-compose-field mail-recipient-field">
                  <label htmlFor="mail-to">To</label>
                  {composeErrors.toId ? (
                    <p className="mail-error" id="mail-to-error" role="alert">
                      {composeErrors.toId}
                    </p>
                  ) : null}
                  <div
                    className="mail-recipient-box"
                    onBlur={handleRecipientBlur}
                  >
                    {selectedRecipient ? (
                      <span className="mail-recipient-chip">
                        <ProfileAvatar
                          className="mail-recipient-chip-avatar"
                          userId={selectedRecipient.id}
                          fallback={selectedRecipient.avatar}
                          ariaHidden
                        />
                        <span className="mail-recipient-chip-text">
                          <strong>{selectedRecipient.displayName}</strong>
                          <span>@{selectedRecipient.username}</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${selectedRecipient.displayName}`}
                          onClick={removeRecipient}
                        >
                          ×
                        </button>
                      </span>
                    ) : null}
                    <input
                      ref={toFieldRef}
                      id="mail-to"
                      name="to"
                      type="text"
                      role="combobox"
                      autoComplete="off"
                      aria-autocomplete="list"
                      aria-expanded={toListOpen}
                      aria-controls="mail-to-results"
                      aria-activedescendant={
                        toListOpen && activeRecipient
                          ? `mail-to-option-${toActiveIndex}`
                          : undefined
                      }
                      aria-invalid={Boolean(composeErrors.toId)}
                      aria-describedby={
                        composeErrors.toId
                          ? "mail-to-hint mail-to-error"
                          : "mail-to-hint"
                      }
                      value={toQuery}
                      placeholder={
                        selectedRecipient
                          ? "Search to change recipient"
                          : "Search people you follow by name or username"
                      }
                      onFocus={openRecipientList}
                      onClick={() => {
                        if (!toListOpen) openRecipientList();
                      }}
                      onChange={(event) =>
                        changeRecipientQuery(event.target.value)
                      }
                      onKeyDown={handleRecipientKeyDown}
                    />
                    {toListOpen ? (
                      <div
                        className="mail-recipient-results"
                        id="mail-to-results"
                        onMouseDown={(event) => event.preventDefault()}
                      >
                        {followedRecipients.length === 0 ? (
                          <p className="mail-recipient-empty" role="status">
                            You are not following anyone yet. Follow people to
                            write to them.
                          </p>
                        ) : filteredRecipients.length === 0 ? (
                          <p className="mail-recipient-empty" role="status">
                            No one you follow matches “{toQuery.trim()}”.
                          </p>
                        ) : (
                          <ul
                            className="mail-recipient-options"
                            role="listbox"
                            aria-label="People you follow"
                          >
                            {filteredRecipients.map((account, index) => {
                              const effectiveAccount = applyFounderGrantToActor(
                                account,
                                account.id,
                                founderGrantIds
                              );
                              return (
                              <li
                                key={account.id}
                                id={`mail-to-option-${index}`}
                                role="option"
                                aria-selected={account.id === toId}
                                className={`mail-recipient-option${index === toActiveIndex ? " is-active" : ""}`}
                                onMouseEnter={() => setToActiveIndex(index)}
                                onClick={() => chooseRecipient(account)}
                              >
                                <ProfileAvatar
                                  className="mail-recipient-avatar"
                                  userId={account.id}
                                  fallback={account.avatar}
                                  ariaHidden
                                />
                                <span className="mail-recipient-option-text">
                                  <strong>{account.displayName}</strong>
                                  <span>@{account.username}</span>
                                </span>
                                {effectiveAccount.verified ? (
                                  <VerifiedSeal
                                    className="notification-verified-seal"
                                    variant={
                                      effectiveAccount.verificationType ?? "standard"
                                    }
                                    userId={account.id}
                                  />
                                ) : null}
                                {account.id === toId ? (
                                  <span
                                    className="mail-recipient-check"
                                    aria-hidden="true"
                                  >
                                    ✓
                                  </span>
                                ) : null}
                              </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>
                  <small id="mail-to-hint">
                    Search the people you follow by name or username.
                  </small>
                </div>

                <label className="mail-compose-field" htmlFor="mail-subject">
                  Subject
                  <input
                    ref={subjectFieldRef}
                    id="mail-subject"
                    name="subject"
                    type="text"
                    maxLength={MAIL_SUBJECT_MAX_LENGTH}
                    value={subject}
                    required
                    placeholder="What is this letter about?"
                    aria-invalid={Boolean(composeErrors.subject)}
                    aria-describedby={
                      composeErrors.subject
                        ? "mail-subject-hint mail-subject-error"
                        : "mail-subject-hint"
                    }
                    onChange={(event) => {
                      setSubject(event.target.value);
                      clearComposeError("subject");
                    }}
                  />
                  <small id="mail-subject-hint">
                    A clear subject helps the other person find the thread later.
                  </small>
                </label>
                {composeErrors.subject ? (
                  <p className="mail-error" id="mail-subject-error" role="alert">
                    {composeErrors.subject}
                  </p>
                ) : null}

                <MailMessageComposer
                  idPrefix="mail-compose"
                  avatar={viewerAvatar}
                  avatarImage={profileAvatarImage}
                  heading={
                    selectedRecipient ? (
                      <>
                        Writing to <strong>{selectedRecipient.displayName}</strong>
                      </>
                    ) : (
                      "Write your letter"
                    )
                  }
                  textareaLabel="Message"
                  placeholder="Write your letter…"
                  submitLabel="Send mail"
                  text={composeBody}
                  onTextChange={(value) => {
                    setComposeBody(value);
                    clearComposeError("body");
                  }}
                  images={composeImages}
                  onImagesChange={(images) => {
                    setComposeImages(images);
                    clearComposeError("body");
                  }}
                  tags={composeTags}
                  onTagsChange={setComposeTags}
                  tagInput={composeTagInput}
                  onTagInputChange={setComposeTagInput}
                  textareaRef={composeBodyRef}
                  onSubmit={submitNewMail}
                  audienceLabel={
                    selectedRecipient
                      ? `Private to ${selectedRecipient.displayName}`
                      : "Private letter"
                  }
                  audienceNote={
                    selectedRecipient
                      ? `Only you and ${selectedRecipient.displayName} can read this letter.`
                      : "Only you and the person you choose can read this letter."
                  }
                  error={composeErrors.body}
                  hint="The thread opens in Sent after you send."
                  secondaryAction={
                    <button
                      className="mail-secondary-button"
                      type="button"
                      onClick={cancelCompose}
                    >
                      Cancel
                    </button>
                  }
                />
              </form>
            </div>
          ) : selectedThread ? (
            <div className="mail-thread-view">
              <div className="mail-reader-head">
                <p className="eyebrow">
                  {selectedThread.hasInbox ? "Thread" : "Sent mail"}
                </p>
                <h2
                  ref={threadHeadingRef}
                  className="mail-reader-subject"
                  tabIndex={-1}
                >
                  {selectedThread.subject}
                </h2>
                <p className="mail-reader-meta">
                  {selectedThread.messages.length}{" "}
                  {selectedThread.messages.length === 1 ? "letter" : "letters"} ·
                  with {correspondentNames}
                </p>
              </div>

              <form
                className="mail-reply"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitReply();
                }}
                noValidate
              >
                <MailMessageComposer
                  key={selectedThread.id}
                  idPrefix="mail-reply"
                  avatar={viewerAvatar}
                  avatarImage={profileAvatarImage}
                  heading={
                    <>
                      Replying to <strong>{replyTargetName}</strong>
                    </>
                  }
                  textareaLabel={`Reply to ${replyTargetName}`}
                  placeholder={`Write back to ${replyTargetName}…`}
                  submitLabel="Send reply"
                  text={replyBody}
                  onTextChange={(value) => {
                    setReplyBody(value);
                    if (replyError) setReplyError("");
                    if (replyStatus) setReplyStatus("");
                  }}
                  images={replyImages}
                  onImagesChange={(images) => {
                    setReplyImages(images);
                    if (replyError) setReplyError("");
                    if (replyStatus) setReplyStatus("");
                  }}
                  tags={replyTags}
                  onTagsChange={(tags) => {
                    setReplyTags(tags);
                    if (replyError) setReplyError("");
                    if (replyStatus) setReplyStatus("");
                  }}
                  tagInput={replyTagInput}
                  onTagInputChange={(value) => {
                    setReplyTagInput(value);
                    if (replyError) setReplyError("");
                    if (replyStatus) setReplyStatus("");
                  }}
                  textareaRef={replyFieldRef}
                  onSubmit={submitReply}
                  audienceLabel={`Private to ${replyTargetName}`}
                  error={replyError}
                  status={replyStatus}
                />
              </form>

              <ol
                className="mail-thread"
                aria-label={`Letters in ${selectedThread.subject}`}
              >
                {newestFirstMessages.map((message, index) => {
                  const sender = applyFounderGrantToActor(
                    accountsById.get(message.fromId) ??
                      createFallbackMailAccount(message.fromId),
                    message.fromId,
                    founderGrantIds
                  );
                  const recipient =
                    accountsById.get(message.toId) ??
                    createFallbackMailAccount(message.toId);
                  const isOwn = message.fromId === viewer.id;
                  const isNewest = index === 0;
                  const letterNumber = selectedThread.messages.length - index;

                  return (
                    <li
                      key={message.id}
                      ref={isNewest ? threadNewestRef : undefined}
                      className={`mail-letter${isOwn ? " is-own" : ""}`}
                    >
                      <div className="mail-letter-head">
                        <ProfileAvatar
                          className="mail-letter-avatar"
                          userId={sender.id}
                          fallback={sender.avatar}
                          ariaHidden
                        />
                        <div className="mail-letter-who">
                          <span className="mail-letter-from">
                            <strong>
                              {sender.displayName}
                              {isOwn ? " (you)" : ""}
                            </strong>
                            {sender.verified ? (
                              <VerifiedSeal
                                className="notification-verified-seal"
                                variant={sender.verificationType ?? "standard"}
                                userId={sender.id}
                              />
                            ) : null}
                          </span>
                          <span className="mail-letter-to">
                            to {message.toId === viewer.id ? "you" : recipient.displayName}
                          </span>
                        </div>
                        <span className="mail-letter-meta">
                          <span className="mail-letter-number">#{letterNumber}</span>
                          <time dateTime={message.sentAt}>
                            {formatMailTimestamp(message.sentAt)}
                          </time>
                        </span>
                      </div>
                      {message.body ? (
                        <div className="mail-letter-body">{message.body}</div>
                      ) : null}
                      {message.images?.length ? (
                        <MailLetterImages
                          images={message.images}
                          authorName={sender.displayName}
                        />
                      ) : null}
                      {message.tags?.length ? (
                        <div className="tag-row post-tags mail-letter-tags">
                          {message.tags.map((tag) => (
                            <span className="tag" key={tag}>
                              #{tag}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="mail-empty-reader">
              <span className="mail-empty-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
                </svg>
              </span>
              <h2>Choose a letter</h2>
              <p>
                Pick a thread from your mailbox to read the conversation. New
                letters show at the top.
              </p>
              <button className="primary-action" type="button" onClick={openCompose}>
                Write a letter
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
