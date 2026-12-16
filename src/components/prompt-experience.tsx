"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { useAuth } from "@/components/auth-provider";
import { useFollow } from "@/components/follow-provider";
import { VERIFIED_DEMO_USER_ID } from "@/lib/auth-session";
import { demoPeople } from "@/lib/demo-people";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { promptResponsePreviews, type DailyPrompt } from "@/lib/daily-prompt";
import { profileNameColorStyles } from "@/lib/personalization";
import { VerifiedSeal } from "@/components/verified-seal";

export function PromptExperience({ prompt }: { prompt: DailyPrompt }) {
  const { nameColor, displayName: profileDisplayName } = useProfileAppearance();
  const { user } = useAuth();
  const { followedUserIds } = useFollow();
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const followedResponseCount = promptResponsePreviews.filter((response) => followedUserIds.has(response.userId)).length;

  useEffect(() => {
    if (!photo) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // A response draft belongs to the account that started it.
  useEffect(() => {
    setPhoto(null);
    setCaption("");
    setSubmitted(false);
  }, [user?.id]);

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    setPhoto(event.target.files?.[0] ?? null);
    setSubmitted(false);
  }

  return (
    <div className="prompt-experience">
      {!user ? (
        <SignInPrompt
          eyebrow="Members only"
          title="Sign in to answer today's prompt"
          description="You can read the prompt as a guest. Sign in to share a photo response and see your network's answers."
          actionLabel="Sign in to participate"
        />
      ) : null}

      <section className="prompt-card prompt-focus-card">
        <div className="prompt-card-heading">
          <div>
            <p className="eyebrow">Today&apos;s prompt</p>
            <span className="pill soft">{prompt.category.replaceAll("-", " ")}</span>
          </div>
          <span className="prompt-arrival">Arrived at a surprise moment</span>
        </div>
        <h2>{prompt.question}</h2>
        <p className="prompt-optional">Participation is optional.</p>

        {user ? (
          <>
            <label className="photo-picker">
              <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} />
              <span className="camera-icon" aria-hidden="true">📷</span>
              <strong>{photo ? "Choose a different photo" : "Take photo"}</strong>
              <small>A photo is required to participate</small>
            </label>

            {previewUrl ? <img className="prompt-photo-preview" src={previewUrl} alt="Selected response preview" /> : null}

            <label className="caption-field">
              <span>Caption <em>optional</em></span>
              <textarea value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Add a caption..." rows={3} />
            </label>

            <button className="primary-action prompt-submit" type="button" disabled={!photo || submitted} onClick={() => setSubmitted(true)}>
              {submitted ? "Response shared" : "Share response"}
            </button>
          </>
        ) : (
          <Link className="primary-action prompt-submit prompt-signin-action" href="/login">
            Sign in to share a response
          </Link>
        )}
      </section>

      {submitted ? (
        <section className="prompt-responses">
          <div className="section-header prompt-responses-heading">
            <div>
              <p className="eyebrow">After your response</p>
              <h2>How others answered</h2>
            </div>
            <span className="muted">
              {!user
                ? "Sign in to see responses"
                : followedResponseCount > 0
                  ? `${followedResponseCount} people you follow`
                  : "Demo community responses"}
            </span>
          </div>
          <div className="response-grid">
            {promptResponsePreviews.map((response) => {
              const person = demoPeople.find((entry) => entry.userId === response.userId);
              const responseName = user && response.userId === user.id && profileDisplayName
                ? profileDisplayName
                : response.displayName;
              return (
                <article key={response.userId} className="response-card">
                  <div className="avatar">{responseName.slice(0, 2).toUpperCase()}</div>
                  <div>
                    <strong style={response.userId === VERIFIED_DEMO_USER_ID ? { color: profileNameColorStyles[nameColor] } : undefined}>
                      {responseName}
                    </strong>
                    {person?.verified ? (
                      <VerifiedSeal
                        className="comment-verified-seal"
                        variant={person.verificationType ?? "standard"}
                        userId={person.userId}
                      />
                    ) : null}
                    <p>{response.text}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="prompt-response-teaser panel">
          <p className="panel-label">Responses from your network</p>
          <h3>
            {!user
              ? "Sign in to see who answered."
              : followedResponseCount > 0
                ? `${followedResponseCount} people you follow have answered.`
                : "Follow people to see their answers here."}
          </h3>
          <p className="muted">
            {!user
              ? "Sign in to share a photo and see the responses."
              : followedResponseCount > 0
                ? "Share your photo to see the responses."
                : "Share your photo to join the community conversation."}
          </p>
        </section>
      )}
    </div>
  );
}
