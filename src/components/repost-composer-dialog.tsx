"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { submitOnEnter } from "@/lib/enter-submit";
import {
  buildPostPoll,
  getPollDraftError
} from "@/lib/post-poll";
import type { RepostContent } from "@/lib/post-reposts";
import { EmotePicker } from "./emote-picker";
import type { FeedPost } from "./feed-post-card";
import { PollDraftEditor } from "./poll-draft-editor";

function getPreviewAuthor(post: FeedPost) {
  return post.repostedBy?.displayName ?? post.author?.displayName ?? "this post";
}

function getPreviewText(post: FeedPost) {
  let current: FeedPost | undefined = post;
  while (current) {
    const text = current.text?.trim();
    if (text) {
      return text;
    }
    if (!current.originalPost) {
      if (current.images?.length) {
        return "Photo post";
      }
      if (current.poll) {
        return "Poll post";
      }
      return "Post";
    }
    current = current.originalPost;
  }
  return "Post";
}

/**
 * Pop-up composer for quote reposts. It follows the app's modal behavior:
 * portal, focus trap, Escape, backdrop click, scroll lock and an inert app
 * shell. The repost keeps the original post's audience.
 */
export function RepostComposerDialog({
  post,
  audienceLabel,
  onClose,
  onSubmit
}: {
  post: FeedPost;
  audienceLabel?: string;
  onClose: () => void;
  onSubmit: (draft: RepostContent) => void;
}) {
  const [text, setText] = useState("");
  const [pollOpen, setPollOpen] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollMultiple, setPollMultiple] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const addPollButtonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const onSubmitRef = useRef(onSubmit);
  const titleId = useId();
  const descriptionId = useId();
  const textareaId = useId();

  const pollFilled = pollOpen && pollOptions.some((option) => option.trim());
  const pollError = pollOpen ? getPollDraftError(pollOptions) : "";
  const pollReady = pollFilled && !pollError;
  const cleanedText = text.trim();
  const canSubmit =
    (Boolean(cleanedText) || pollReady) && !(pollFilled && Boolean(pollError));

  useEffect(() => {
    onCloseRef.current = onClose;
    onSubmitRef.current = onSubmit;
  }, [onClose, onSubmit]);

  const releaseDialog = useCallback(() => {
    // Remove inert before the parent returns focus to the repost button.
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";
    textareaRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        // The emote picker closes itself first when its grid is open.
        if (panelRef.current?.querySelector(".emote-picker-panel")) {
          return;
        }
        event.preventDefault();
        releaseDialog();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex='0']"
        )
      ].filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (shell && !wasInert) {
        shell.removeAttribute("inert");
      }
      document.body.style.overflow = previousOverflow;
      if (
        previousFocus &&
        document.contains(previousFocus) &&
        !(previousFocus instanceof HTMLButtonElement && previousFocus.disabled)
      ) {
        previousFocus.focus();
      }
    };
  }, [releaseDialog]);

  useEffect(() => {
    if (!pollOpen) {
      return;
    }
    panelRef.current
      ?.querySelector<HTMLInputElement>(".composer-poll-option input")
      ?.focus();
  }, [pollOpen]);

  function removePoll() {
    setPollOpen(false);
    setPollOptions(["", ""]);
    setPollMultiple(false);
    window.requestAnimationFrame(() => addPollButtonRef.current?.focus());
  }

  function submitComposer() {
    if (!canSubmit) {
      return;
    }

    const poll = pollReady ? buildPostPoll(pollOptions, pollMultiple) : null;
    if (!cleanedText && !poll) {
      return;
    }

    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onSubmitRef.current({ text: cleanedText, poll });
  }

  return createPortal(
    <div className="repost-composer-dialog" onClick={releaseDialog}>
      <div
        ref={panelRef}
        className="repost-composer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="repost-composer-head">
          <div>
            <p className="eyebrow">Repost</p>
            <h2 id={titleId}>Add to your repost</h2>
          </div>
          <button
            className="repost-composer-close"
            type="button"
            aria-label="Close repost composer"
            onClick={releaseDialog}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="repost-composer-body">
          <p className="repost-composer-copy" id={descriptionId}>
            Add text, emojis, or a poll to your repost. Your words and poll show
            above the original post.
          </p>

          <div className="repost-composer-preview">
            <span className="repost-composer-preview-label">Reposting</span>
            <strong>{getPreviewAuthor(post)}</strong>
            <p>{getPreviewText(post)}</p>
            {audienceLabel ? (
              <span className="repost-composer-audience">
                Audience: {audienceLabel}. Reposts keep the audience of the original post.
              </span>
            ) : null}
          </div>

          <div className="repost-composer-field">
            <label htmlFor={textareaId}>Your comment (optional)</label>
            <div className="repost-composer-input">
              <textarea
                ref={textareaRef}
                id={textareaId}
                value={text}
                rows={3}
                placeholder="Add a comment to your repost..."
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => submitOnEnter(event, submitComposer)}
              />
              <EmotePicker
                value={text}
                onChange={setText}
                inputRef={textareaRef}
                label="Add emote to repost"
              />
            </div>
          </div>

          {pollOpen ? (
            <PollDraftEditor
              options={pollOptions}
              allowMultiple={pollMultiple}
              error={pollFilled ? pollError : ""}
              onOptionsChange={setPollOptions}
              onAllowMultipleChange={setPollMultiple}
              onRemove={removePoll}
            />
          ) : (
            <button
              ref={addPollButtonRef}
              className="text-button repost-composer-poll-add"
              type="button"
              onClick={() => setPollOpen(true)}
            >
              <span aria-hidden="true">📊</span> Add poll
            </button>
          )}
        </div>

        <div className="repost-composer-actions">
          <button
            className="repost-composer-cancel"
            type="button"
            onClick={releaseDialog}
          >
            Cancel
          </button>
          <button
            className="primary-action repost-composer-submit"
            type="button"
            disabled={!canSubmit}
            onClick={submitComposer}
          >
            Repost
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
