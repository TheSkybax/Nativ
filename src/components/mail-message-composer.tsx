"use client";

import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, ReactNode, RefObject } from "react";
import { submitOnEnter } from "@/lib/enter-submit";
import {
  MAIL_BODY_MAX_LENGTH,
  MAIL_MAX_IMAGES,
  type MailImage
} from "@/lib/mail";
import { prepareMailImage } from "@/lib/mail-images";
import { getImageFileError } from "@/lib/post-images";
import { getTagSuggestions, parsePostTags } from "@/lib/post-tag-suggestions";
import { EmotePicker } from "./emote-picker";
import { ProfileAvatar } from "./profile-avatar";

/**
 * The message box in Mail. It uses the same emote picker, image attachments,
 * tags, keyboard submit, avatar head and action row as the post composer,
 * with a fixed private audience and no poll tool.
 */
export function MailMessageComposer({
  idPrefix,
  avatar,
  avatarImage,
  heading,
  textareaLabel,
  placeholder,
  submitLabel,
  text,
  onTextChange,
  images,
  onImagesChange,
  tags,
  onTagsChange,
  tagInput,
  onTagInputChange,
  textareaRef,
  onSubmit,
  audienceLabel,
  audienceNote,
  error,
  status,
  hint,
  secondaryAction
}: {
  idPrefix: string;
  avatar: string;
  avatarImage?: string | null;
  heading: ReactNode;
  textareaLabel: string;
  placeholder: string;
  submitLabel: string;
  text: string;
  onTextChange: (value: string) => void;
  images: MailImage[];
  onImagesChange: (images: MailImage[]) => void;
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onSubmit: () => void;
  audienceLabel: string;
  audienceNote?: string;
  error?: string;
  status?: string;
  hint?: string;
  secondaryAction?: ReactNode;
}) {
  const [imageError, setImageError] = useState("");
  const [addingImages, setAddingImages] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const imageInputId = `${idPrefix}-image-input`;
  const noteId = `${idPrefix}-audience-note`;
  const tagsNoteId = `${idPrefix}-tags-note`;
  const errorId = `${idPrefix}-error`;
  const imagesFull = images.length >= MAIL_MAX_IMAGES;
  const canSubmit = Boolean(text.trim()) || images.length > 0;
  const visibleError = error || imageError;
  const showTags =
    Boolean(text.trim()) ||
    images.length > 0 ||
    tags.length > 0 ||
    Boolean(tagInput);
  const tagSuggestions = useMemo(() => {
    const draft = text.trim();
    return draft ? getTagSuggestions(draft, 6) : [];
  }, [text]);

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
    // Clear the picker so choosing the same file again still fires a change.
    event.target.value = "";
    if (!files.length) return;

    const openSlots = MAIL_MAX_IMAGES - images.length;
    if (openSlots <= 0) {
      setImageError(`You can add up to ${MAIL_MAX_IMAGES} images.`);
      return;
    }

    const messages: string[] = [];
    if (files.length > openSlots) {
      messages.push(`You can add up to ${MAIL_MAX_IMAGES} images.`);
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
      setImageError(messages.join(" "));
      restoreFocus(false);
      return;
    }

    setAddingImages(true);
    try {
      const added: MailImage[] = [];
      for (const file of accepted) {
        try {
          added.push(await prepareMailImage(file));
        } catch (error) {
          messages.push(
            error instanceof Error
              ? error.message
              : `"${file.name}" could not be added.`
          );
        }
      }
      if (added.length) {
        onImagesChange([...images, ...added].slice(0, MAIL_MAX_IMAGES));
      }
      setImageError(messages.join(" "));
    } finally {
      setAddingImages(false);
      restoreFocus(images.length + accepted.length >= MAIL_MAX_IMAGES);
    }
  }

  function submitFromKeyboard() {
    if (canSubmit) {
      onSubmit();
    }
  }

  function handleTextKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    submitOnEnter(event, submitFromKeyboard);
  }

  function addTags(value: string) {
    const parsed = parsePostTags(value);
    onTagInputChange("");
    if (!parsed.length) {
      return;
    }
    onTagsChange([
      ...tags,
      ...parsed.filter((tag) => !tags.includes(tag))
    ]);
  }

  function removeTag(tag: string) {
    onTagsChange(tags.filter((entry) => entry !== tag));
  }

  function toggleTag(tag: string) {
    if (tags.includes(tag)) {
      removeTag(tag);
    } else {
      addTags(tag);
    }
  }

  // Enter and comma add tags so Enter never submits the letter from the tag
  // field. Backspace on an empty field removes the last chip.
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

  return (
    <div className="mail-message-composer composer">
      <div className="composer-head">
        <ProfileAvatar
          className="avatar"
          image={avatarImage}
          fallback={avatar}
          ariaHidden
        />
        <span>{heading}</span>
      </div>
      <div className="composer-input">
        <textarea
          ref={textareaRef}
          aria-label={textareaLabel}
          value={text}
          maxLength={MAIL_BODY_MAX_LENGTH}
          onChange={(event) => onTextChange(event.target.value)}
          onKeyDown={handleTextKeyDown}
          placeholder={placeholder}
          rows={3}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <EmotePicker value={text} onChange={onTextChange} inputRef={textareaRef} />
      </div>
      {images.length ? (
        <div
          className={`composer-image-grid ${images.length > 1 ? "is-multi" : ""}`}
        >
          {images.map((image, index) => (
            <div
              className="composer-image-preview"
              key={`${image.url.slice(-40)}-${index}`}
            >
              <img
                src={image.url}
                alt={`Selected image ${index + 1} of ${images.length}`}
              />
              <button
                className="composer-image-remove"
                type="button"
                aria-label={`Remove image ${index + 1}`}
                disabled={addingImages}
                onClick={() => {
                  onImagesChange(
                    images.filter((_, imageIndex) => imageIndex !== index)
                  );
                  setImageError("");
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {showTags ? (
        <div className="composer-tags">
          <div className="composer-tags-head">
            <span className="panel-label">Tags</span>
            <small id={tagsNoteId}>Optional. Tags label this letter.</small>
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
              onChange={(event) => onTagInputChange(event.target.value)}
              onKeyDown={handleTagKeyDown}
              placeholder={
                tags.length
                  ? "Add another tag"
                  : "Add a tag, then press Enter"
              }
              aria-label="Add tags to this letter"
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
              {tagSuggestions.map(({ tag }) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={selected ? "selected" : ""}
                    aria-pressed={selected}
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
              Suggested from words in your letter.
            </small>
          ) : null}
        </div>
      ) : null}
      <p className="sr-only" role="status">
        {addingImages
          ? "Adding images…"
          : images.length
            ? `${images.length} ${images.length === 1 ? "image" : "images"} attached.`
            : ""}
      </p>
      {visibleError ? (
        <p className="composer-error" id={errorId} role="alert">
          {visibleError}
        </p>
      ) : null}
      <div className="composer-actions">
        <div className="composer-tools">
          <input
            ref={imageInputRef}
            id={imageInputId}
            className="sr-only composer-image-input"
            type="file"
            accept="image/*"
            multiple
            disabled={imagesFull || addingImages}
            onChange={addImages}
          />
          <label
            className="text-button composer-image-button"
            htmlFor={imageInputId}
            aria-disabled={imagesFull || addingImages || undefined}
          >
            <span aria-hidden="true">🖼️</span>{" "}
            {addingImages
              ? "Adding images…"
              : images.length
                ? "Add more images"
                : "Add image"}
          </label>
          <div
            className="composer-audience composer-audience-locked"
            aria-describedby={audienceNote ? noteId : undefined}
          >
            <span>Audience</span>
            <strong>{audienceLabel}</strong>
          </div>
        </div>
        <div className="mail-composer-buttons">
          {secondaryAction}
          <button className="primary-action" type="submit" disabled={!canSubmit}>
            {submitLabel}
          </button>
        </div>
      </div>
      {audienceNote || hint ? (
        <div className="mail-composer-meta">
          {audienceNote ? (
            <p className="composer-audience-note" id={noteId}>
              {audienceNote}
            </p>
          ) : null}
          {hint ? <p className="mail-compose-hint">{hint}</p> : null}
        </div>
      ) : null}
      {status ? (
        <p className="mail-reply-status" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
