"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, ReactNode } from "react";
import { getImageFileError, type PostImage } from "../lib/post-images";
import {
  buildPostPoll,
  getPollDraftError,
  maxPollOptionLength,
  minPollOptions,
  type PostPoll
} from "../lib/post-poll";
import {
  getTagSuggestions,
  parsePostTags,
  type TagSuggestionSource
} from "../lib/post-tag-suggestions";
import { submitOnEnter } from "../lib/enter-submit";
import { EmotePicker } from "./emote-picker";
import { ProfileAvatar } from "./profile-avatar";

export type ComposerAudience =
  | "everyone"
  | "verified-only"
  | "followers"
  | "verified-followers";

export type ComposerPostDraft = {
  text: string;
  /** Null when the audience comes from a fixed space, such as a community. */
  visibility: ComposerAudience | null;
  tags: string[];
  poll: PostPoll | null;
  images: PostImage[];
  contentType: "text" | "photo" | "poll";
};

const composerAudienceNotes: Record<ComposerAudience, string> = {
  everyone: "Anyone on Nativ can see this post.",
  "verified-only": "Only verified accounts can see this post.",
  followers: "Only people who follow you can see this post.",
  "verified-followers": "Only verified accounts that follow you can see this post."
};

const maxComposerImages = 4;

type ComposerImage = { url: string; name: string };

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("The image could not be read."));
      }
    };
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });
}

/**
 * Shared post composer for the Following feed and every community page.
 * It owns the draft so both places get the same emoji, image, poll, tag,
 * keyboard and error features.
 */
export function PostComposer({
  idPrefix,
  resetKey,
  avatar,
  avatarImage,
  heading,
  textareaLabel,
  placeholder,
  submitLabel,
  authorDisplayName,
  viewerVerified,
  relatedPosts = [],
  lockedAudience,
  audienceNote,
  className,
  onSubmit
}: {
  idPrefix: string;
  resetKey: string;
  avatar: string;
  avatarImage?: string | null;
  heading: ReactNode;
  textareaLabel: string;
  placeholder: string;
  submitLabel: string;
  authorDisplayName: string;
  viewerVerified: boolean;
  relatedPosts?: readonly TagSuggestionSource[];
  /** Community posts keep their community audience instead of offering a picker. */
  lockedAudience?: { label: string };
  audienceNote?: ReactNode;
  className?: string;
  onSubmit: (draft: ComposerPostDraft) => void;
}) {
  const [text, setText] = useState("");
  const [audience, setAudience] = useState<ComposerAudience>("everyone");
  const [images, setImages] = useState<ComposerImage[]>([]);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollMultiple, setPollMultiple] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [pendingPollFocus, setPendingPollFocus] = useState<number | null>(null);
  const [error, setError] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pollOptionRefs = useRef<Array<HTMLInputElement | null>>([]);

  const imageInputId = `${idPrefix}-image-input`;
  const pollId = `${idPrefix}-poll`;
  const tagsNoteId = `${idPrefix}-tags-note`;
  const audienceNoteId = `${idPrefix}-audience-note`;

  const pollFilled = pollOpen && pollOptions.some((option) => option.trim());
  const pollError = pollOpen ? getPollDraftError(pollOptions) : "";
  const pollReady = pollFilled && !pollError;
  const tagSuggestions = useMemo(() => {
    const draft = [text, ...pollOptions].filter(Boolean).join(" ");
    return draft.trim() ? getTagSuggestions(draft, 6, relatedPosts) : [];
  }, [pollOptions, relatedPosts, text]);
  const suggestionsUseSimilarPosts = tagSuggestions.some(
    (suggestion) => suggestion.fromSimilarPosts
  );
  const showTags =
    Boolean(text.trim()) || images.length > 0 || pollOpen || tags.length > 0 || Boolean(tagInput);

  function resetDraft() {
    setText("");
    setAudience("everyone");
    setImages([]);
    setPollOpen(false);
    setPollOptions(["", ""]);
    setPollMultiple(false);
    setTags([]);
    setTagInput("");
    setPendingPollFocus(null);
    setError("");
  }

  // Drafts belong to one account and, in a community, one community.
  useEffect(() => {
    resetDraft();
  }, [resetKey]);

  useEffect(() => {
    if (pollOpen) {
      pollOptionRefs.current[0]?.focus();
    }
  }, [pollOpen]);

  useEffect(() => {
    if (pendingPollFocus === null) {
      return;
    }

    pollOptionRefs.current[pendingPollFocus]?.focus();
    setPendingPollFocus(null);
  }, [pendingPollFocus]);

  // The file picker normally gives focus back to the input, but on some
  // systems it leaves the page unfocused. Only then put focus back, and never
  // move it away from a field the person already moved to.
  function restoreFocus(inputWillDisable: boolean) {
    const active = document.activeElement;
    const focusIsUnset = !active || active === document.body;

    if (inputWillDisable) {
      if (focusIsUnset || active === imageInputRef.current) {
        textareaRef.current?.focus();
      }
      return;
    }

    if (focusIsUnset) {
      imageInputRef.current?.focus();
    }
  }

  async function addImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Clear the picker so choosing the same files again still fires a change.
    event.target.value = "";
    if (!files.length) return;

    const openSlots = maxComposerImages - images.length;
    if (openSlots <= 0) {
      setError(`You can add up to ${maxComposerImages} images.`);
      return;
    }

    const messages: string[] = [];
    if (files.length > openSlots) {
      messages.push(`You can add up to ${maxComposerImages} images.`);
    }

    const accepted = files.slice(0, openSlots).filter((file) => {
      const fileError = getImageFileError(file);
      if (fileError) {
        messages.push(fileError);
        return false;
      }

      return true;
    });

    if (!accepted.length) {
      setError(messages.join(" "));
      restoreFocus(false);
      return;
    }

    try {
      const added = await Promise.all(
        accepted.map(async (file) => ({ url: await readFileAsDataUrl(file), name: file.name }))
      );
      setImages((current) => [...current, ...added].slice(0, maxComposerImages));
      setError(messages.join(" "));
    } catch {
      setError("One of those images could not be read. Try another file.");
    } finally {
      restoreFocus(images.length + accepted.length >= maxComposerImages);
    }
  }

  function addPollOption() {
    setPendingPollFocus(pollOptions.length);
    setPollOptions((options) => [...options, ""]);
  }

  // A pasted list such as "art, technology" becomes one tag per item.
  function addTags(value: string) {
    const parsed = parsePostTags(value);
    setTagInput("");
    if (!parsed.length) {
      return;
    }

    setTags((current) => [...current, ...parsed.filter((tag) => !current.includes(tag))]);
  }

  function removeTag(tag: string) {
    setTags((current) => current.filter((entry) => entry !== tag));
  }

  function toggleTag(tag: string) {
    if (tags.includes(tag)) {
      removeTag(tag);
    } else {
      addTags(tag);
    }
  }

  // Enter and comma add tags so Enter never jumps to the Post button. The
  // visible Add tag button does the same for touch keyboards; Backspace on an
  // empty field removes the last chip.
  function handleTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTags(tagInput);
      return;
    }

    if (event.key === "Backspace" && !tagInput && tags.length) {
      removeTag(tags[tags.length - 1]);
    }
  }

  function submitComposer() {
    const cleanedText = text.trim();
    const hasImages = images.length > 0;

    if (pollFilled && pollError) {
      setError(pollError);
      return;
    }

    const poll = pollReady ? buildPostPoll(pollOptions, pollMultiple) : null;
    if (!cleanedText && !hasImages && !poll) return;

    const parsedTags = parsePostTags([...tags, tagInput].join(","));
    const postedImages: PostImage[] = hasImages
      ? images.map((image, index) => ({
          url: image.url,
          alt: images.length === 1
            ? `Image shared by ${authorDisplayName}`
            : `Image ${index + 1} of ${images.length} shared by ${authorDisplayName}`
        }))
      : [];

    onSubmit({
      text: cleanedText,
      visibility: lockedAudience ? null : audience,
      tags: parsedTags,
      poll,
      images: postedImages,
      contentType: poll ? "poll" : hasImages ? "photo" : "text"
    });
    resetDraft();
  }

  return (
    <form
      className={`composer panel${className ? ` ${className}` : ""}`}
      onSubmit={(event) => {
        event.preventDefault();
        submitComposer();
      }}
    >
      <div className="composer-head">
        <ProfileAvatar className="avatar" image={avatarImage} fallback={avatar} />
        <span>{heading}</span>
      </div>
      <div className="composer-input">
        <textarea
          ref={textareaRef}
          aria-label={textareaLabel}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => submitOnEnter(event, submitComposer)}
          placeholder={placeholder}
          rows={3}
        />
        <EmotePicker value={text} onChange={setText} inputRef={textareaRef} />
      </div>
      {images.length ? (
        <div className={`composer-image-grid ${images.length > 1 ? "is-multi" : ""}`}>
          {images.map((image, index) => (
            <div className="composer-image-preview" key={`${image.name}-${index}`}>
              <img
                src={image.url}
                alt={`Selected image ${index + 1} of ${images.length}: ${image.name}`}
              />
              <button
                className="composer-image-remove"
                type="button"
                aria-label={`Remove image ${index + 1}: ${image.name}`}
                onClick={() => {
                  setImages((current) =>
                    current.filter((_, imageIndex) => imageIndex !== index)
                  );
                  setError("");
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {pollOpen ? (
        <div className="composer-poll" id={pollId}>
          <div className="composer-poll-head">
            <span>Poll options</span>
            <button
              className="composer-poll-remove"
              type="button"
              onClick={() => {
                setPollOpen(false);
                setPollOptions(["", ""]);
                setPollMultiple(false);
                setPendingPollFocus(null);
                setError("");
              }}
            >
              Remove poll
            </button>
          </div>
          <div className="composer-poll-options">
            {pollOptions.map((option, index) => (
              <div className="composer-poll-option" key={index}>
                <input
                  ref={(input) => {
                    pollOptionRefs.current[index] = input;
                  }}
                  value={option}
                  maxLength={maxPollOptionLength}
                  placeholder={`Option ${index + 1}`}
                  aria-label={`Poll option ${index + 1}`}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                    }
                  }}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPollOptions((options) =>
                      options.map((current, optionIndex) =>
                        optionIndex === index ? value : current
                      )
                    );
                  }}
                />
                {pollOptions.length > minPollOptions ? (
                  <button
                    className="composer-poll-option-remove"
                    type="button"
                    aria-label={`Remove poll option ${index + 1}`}
                    onClick={() =>
                      setPollOptions((options) =>
                        options.filter((_, optionIndex) => optionIndex !== index)
                      )
                    }
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <div className="composer-poll-footer">
            <button className="composer-poll-add" type="button" onClick={addPollOption}>
              + Add option
            </button>
            <label className="composer-poll-multiple">
              <input
                type="checkbox"
                checked={pollMultiple}
                onChange={(event) => setPollMultiple(event.target.checked)}
              />
              Allow multiple choice
            </label>
          </div>
          {pollFilled && pollError ? <p className="composer-poll-hint">{pollError}</p> : null}
        </div>
      ) : null}
      {showTags ? (
        <div className="composer-tags">
          <div className="composer-tags-head">
            <span className="panel-label">Tags</span>
            <small id={tagsNoteId}>Optional. Tags help people find your post.</small>
          </div>
          <div className="composer-tag-field">
            {tags.map((tag) => (
              <span className="composer-tag-chip" key={tag}>
                #{tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => removeTag(tag)}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={handleTagKeyDown}
              placeholder={tags.length ? "Add another tag" : "Add a tag, then press Enter"}
              aria-label="Add tags to this post"
              aria-describedby={tagsNoteId}
            />
            {tagInput.trim() ? (
              <button
                className="composer-tag-add"
                type="button"
                onClick={() => addTags(tagInput)}
              >
                Add tag
              </button>
            ) : null}
          </div>
          {tagSuggestions.length ? (
            <div
              className="post-tag-suggestions composer-tag-suggestions"
              role="group"
              aria-label="Suggested tags"
            >
              {tagSuggestions.map(({ tag, fromSimilarPosts }) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={selected ? "selected" : ""}
                    aria-pressed={selected}
                    title={fromSimilarPosts ? "Other people used this tag on similar posts" : undefined}
                    onClick={() => toggleTag(tag)}
                  >
                    {selected ? "✓" : "+"} #{tag}
                  </button>
                );
              })}
            </div>
          ) : null}
          {tagSuggestions.length ? (
            <small className="composer-tags-source">
              {suggestionsUseSimilarPosts
                ? "Suggested from your words and from tags other people used on similar posts."
                : "Suggested from words in your post."}
            </small>
          ) : null}
        </div>
      ) : null}
      <p className="sr-only" role="status">
        {images.length
          ? `${images.length} ${images.length === 1 ? "image" : "images"} attached.`
          : ""}
      </p>
      {error ? <p className="composer-error" role="alert">{error}</p> : null}
      <div className="composer-actions">
        <div className="composer-tools">
          <input
            ref={imageInputRef}
            id={imageInputId}
            className="sr-only composer-image-input"
            type="file"
            accept="image/*"
            multiple
            disabled={images.length >= maxComposerImages}
            onChange={addImages}
          />
          <label
            className="text-button composer-image-button"
            htmlFor={imageInputId}
            aria-disabled={images.length >= maxComposerImages || undefined}
          >
            <span aria-hidden="true">🖼️</span>{" "}
            {images.length ? "Add more images" : "Add image"}
          </label>
          <button
            className="text-button composer-tool-button"
            type="button"
            aria-expanded={pollOpen}
            aria-controls={pollOpen ? pollId : undefined}
            onClick={() => {
              if (pollOpen) {
                pollOptionRefs.current[0]?.focus();
              } else {
                setPollOpen(true);
              }
            }}
          >
            <span aria-hidden="true">📊</span> Add poll
          </button>
          {lockedAudience ? (
            <div
              className="composer-audience composer-audience-locked"
              aria-describedby={audienceNoteId}
            >
              <span>Audience</span>
              <strong>{lockedAudience.label}</strong>
            </div>
          ) : (
            <label className="composer-audience">
              <span>Audience</span>
              <select
                value={audience}
                aria-describedby={audienceNoteId}
                onChange={(event) => setAudience(event.target.value as ComposerAudience)}
              >
                <option value="everyone">Everyone</option>
                <option value="verified-only" disabled={!viewerVerified}>
                  Verified only
                </option>
                <option value="followers">Followers only</option>
                <option value="verified-followers" disabled={!viewerVerified}>
                  Verified AND Following
                </option>
              </select>
            </label>
          )}
        </div>
        <button
          className="primary-action"
          type="submit"
          disabled={
            (!text.trim() && images.length === 0 && !pollReady) ||
            (pollFilled && Boolean(pollError))
          }
        >
          {submitLabel}
        </button>
      </div>
      <p className="composer-audience-note" id={audienceNoteId}>
        {audienceNote ??
          `${composerAudienceNotes[audience]}${
            !viewerVerified ? " Verified audiences need a verified account." : ""
          }`}
      </p>
    </form>
  );
}
