"use client";

import { maxPollOptionLength, minPollOptions } from "@/lib/post-poll";

export function PollDraftEditor({
  options,
  allowMultiple,
  error,
  onOptionsChange,
  onAllowMultipleChange,
  onRemove
}: {
  options: string[];
  allowMultiple: boolean;
  error: string;
  onOptionsChange: (options: string[]) => void;
  onAllowMultipleChange: (allowMultiple: boolean) => void;
  onRemove: () => void;
}) {
  return (
    <div className="composer-poll">
      <div className="composer-poll-head">
        <span>Poll options</span>
        <button className="composer-poll-remove" type="button" onClick={onRemove}>
          Remove poll
        </button>
      </div>
      <div className="composer-poll-options">
        {options.map((option, index) => (
          <div className="composer-poll-option" key={index}>
            <input
              value={option}
              maxLength={maxPollOptionLength}
              placeholder={`Option ${index + 1}`}
              aria-label={`Poll option ${index + 1}`}
              onChange={(event) => {
                const value = event.target.value;
                onOptionsChange(options.map((current, optionIndex) => (
                  optionIndex === index ? value : current
                )));
              }}
            />
            {options.length > minPollOptions ? (
              <button
                className="composer-poll-option-remove"
                type="button"
                aria-label={`Remove poll option ${index + 1}`}
                onClick={() => onOptionsChange(
                  options.filter((_, optionIndex) => optionIndex !== index)
                )}
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="composer-poll-footer">
        <button
          className="composer-poll-add"
          type="button"
          onClick={() => onOptionsChange([...options, ""])}
        >
          + Add option
        </button>
        <label className="composer-poll-multiple">
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(event) => onAllowMultipleChange(event.target.checked)}
          />
          Allow multiple choice
        </label>
      </div>
      {error ? <p className="composer-poll-hint">{error}</p> : null}
    </div>
  );
}
