"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useFollow } from "@/components/follow-provider";
import { LinkedText } from "@/components/linked-text";
import { PersonLink } from "@/components/person-link";
import { ProfileAvatar } from "@/components/profile-avatar";
import { DailyPictureCameraIcon } from "@/components/daily-picture-icon";
import { DailyPictureCaptureDialog } from "@/components/daily-picture-capture-dialog";
import { DailyPicturePhotoView } from "@/components/daily-picture-photo";
import { useDailyPicture } from "@/components/daily-picture-provider";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { VerifiedSeal } from "@/components/verified-seal";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { useRootBackdrop } from "@/components/use-root-backdrop";
import {
  formatCalendarDate,
  formatDailyPictureTime,
  formatMinutesAfterNotification,
  formatTimeRemaining,
  getFollowedDailyPictures,
  getMinutesAfterNotification,
  todayResponses,
  yesterdayPictures,
  type DailyPicturePhoto
} from "@/lib/daily-picture";
import { demoPeople } from "@/lib/demo-people";
import { profileNameColorStyles } from "@/lib/personalization";
import { detectMobileDevice } from "@/lib/picture-capture";
import { getImageFileError } from "@/lib/post-images";

function DailyPictureHeading({ status }: { status?: string }) {
  const headingRef = useRef<HTMLDivElement | null>(null);
  useRootBackdrop(headingRef);

  return (
    <header className="daily-picture-heading-row">
      <div ref={headingRef} className="root-backdrop-target">
        <p className="eyebrow">One moment a day</p>
        <h1>Daily Picture</h1>
      </div>
      {status ? <span className="pill soft">{status}</span> : null}
    </header>
  );
}

function FollowedResponsesSection({
  isOpen,
  isShared,
  signedIn,
  timeLabel,
  responses
}: {
  isOpen: boolean;
  isShared: boolean;
  signedIn: boolean;
  timeLabel: string;
  responses: DailyPicturePhoto[];
}) {
  return (
    <section
      className="panel daily-picture-responses"
      aria-labelledby="daily-picture-responses-heading"
    >
      <div className="daily-picture-responses-heading">
        <div>
          <p className="eyebrow">People you follow</p>
          <h2 id="daily-picture-responses-heading">How they responded</h2>
        </div>
        {isOpen && signedIn && responses.length ? (
          <span className="muted">
            {responses.length} {responses.length === 1 ? "response" : "responses"}
          </span>
        ) : null}
      </div>

      {!isOpen ? (
        <p className="daily-picture-responses-empty">
          Today&apos;s responses appear after {timeLabel}.
        </p>
      ) : !signedIn ? (
        <p className="daily-picture-responses-empty">
          Sign in to see how people you follow responded.
        </p>
      ) : responses.length === 0 ? (
        <p className="daily-picture-responses-empty">
          No one you follow has posted today&apos;s picture yet.
        </p>
      ) : (
        <>
          {!isShared ? (
            <p className="daily-picture-responses-note">
              Their photos stay hidden until you post yours. Only their captions show now.
            </p>
          ) : null}
          <div className="daily-picture-response-grid">
            {responses.map((picture) => {
              const person = demoPeople.find((entry) => entry.userId === picture.userId);

              return (
                <article
                  key={picture.id}
                  className={`daily-picture-card daily-picture-response-card${isShared ? " is-revealed" : ""}`}
                >
                  {isShared ? (
                    <DailyPicturePhotoView
                      src={picture.imageUrl}
                      alt={picture.alt}
                      className="daily-picture-card-photo daily-picture-response-photo"
                    />
                  ) : null}
                  <div className="daily-picture-card-body">
                    <ProfileAvatar
                      className="avatar daily-picture-avatar"
                      userId={picture.userId}
                      fallback={picture.avatar}
                    />
                    <div className="daily-picture-card-copy">
                      <div className="daily-picture-author-line">
                        <strong><PersonLink userId={picture.userId}>{picture.displayName}</PersonLink></strong>
                        {person?.verified ? (
                          <VerifiedSeal
                            className="comment-verified-seal"
                            variant={person.verificationType ?? "standard"}
                            userId={person.userId}
                          />
                        ) : null}
                      </div>
                      <p className="daily-picture-caption"><LinkedText text={picture.caption} /></p>
                      <p className="daily-picture-timing">
                        Posted {formatMinutesAfterNotification(picture.minutesAfterNotification)} after the notification.
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

export function DailyPictureExperience() {
  const { nameColor, displayName: profileDisplayName } = useProfileAppearance();
  const { user, ready: authReady } = useAuth();
  const { followedUserIds } = useFollow();
  const daily = useDailyPicture();
  const [now, setNow] = useState<Date | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [sharedPreviewUrl, setSharedPreviewUrl] = useState<string | null>(null);
  const [captureDialogOpen, setCaptureDialogOpen] = useState(false);
  const [mobileDevice, setMobileDevice] = useState<boolean | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickerButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMobileDevice(detectMobileDevice());
  }, []);

  useEffect(() => {
    function update() {
      setNow(new Date());
    }

    update();
    const interval = window.setInterval(update, 15_000);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        update();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!photo) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // The shared picture stays in the provider across page changes. Rebuild a
  // temporary preview URL whenever this page shows it.
  useEffect(() => {
    if (!daily.todayPost) {
      setSharedPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(daily.todayPost.file);
    setSharedPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [daily.todayPost]);

  // Keep the countdown in step when the page switches between yesterday's
  // gallery and today's capture, including at midnight.
  useEffect(() => {
    setNow(new Date());
  }, [daily.dateKey, daily.isOpen]);

  // A picture and caption belong to the account and day that started them.
  useEffect(() => {
    setPhoto(null);
    setCaption("");
    setPhotoError("");
    setCaptureDialogOpen(false);
  }, [user?.id, daily.dateKey]);

  function applySelectedPhoto(file: File) {
    const fileError = getImageFileError(file);
    if (fileError) {
      setPhotoError(fileError);
      setPhoto(null);
      return;
    }

    setPhotoError("");
    setPhoto(file);
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    // Clear the input so taking a photo again still fires a change.
    event.target.value = "";
    if (!file) {
      return;
    }

    applySelectedPhoto(file);
  }

  function handlePickerClick() {
    if (detectMobileDevice()) {
      fileInputRef.current?.click();
      return;
    }

    // The dialog returns focus to this button when it closes. Focus it first
    // because Safari does not focus a button clicked with a mouse.
    pickerButtonRef.current?.focus();
    setCaptureDialogOpen(true);
  }

  function closeCaptureDialog() {
    setCaptureDialogOpen(false);
  }

  function handleDialogPhoto(file: File) {
    applySelectedPhoto(file);
    closeCaptureDialog();
  }

  function sharePicture() {
    if (!user || !photo) {
      return;
    }

    daily.shareTodayPicture({ userId: user.id, file: photo, caption });
  }

  const followedResponses = getFollowedDailyPictures(
    todayResponses,
    followedUserIds,
    user?.id
  );

  if (!daily.ready || !authReady) {
    return (
      <div className="daily-picture-page">
        <DailyPictureHeading />
        <section className="panel daily-picture-loading" role="status">
          Finding today&apos;s notification time...
        </section>
      </div>
    );
  }

  const timeLabel = formatDailyPictureTime(daily.opensAt);
  const opensAt = new Date(daily.opensAt);
  const millisecondsRemaining = now
    ? Math.max(0, opensAt.getTime() - now.getTime())
    : null;
  const remainingCopy =
    millisecondsRemaining === null
      ? ""
      : millisecondsRemaining > 0
        ? `Opens in ${formatTimeRemaining(millisecondsRemaining)}.`
        : "Opening now.";
  const displayName = profileDisplayName ?? user?.displayName ?? "";
  const todayPost = daily.todayPost;
  const isShared = todayPost !== null;
  const sharedMinutesAfterNotification = todayPost
    ? getMinutesAfterNotification(daily.opensAt, todayPost.sharedAt)
    : 0;
  const sharedImageUrl = sharedPreviewUrl ?? previewUrl;
  const statusLabel = daily.isOpen
    ? isShared
      ? "Shared today"
      : "Open now"
    : `Opens ${timeLabel}`;

  return (
    <div className="daily-picture-page">
      <DailyPictureHeading status={statusLabel} />

      {daily.isOpen ? (
        !user ? (
          <SignInPrompt
            eyebrow={`Opened at ${timeLabel}`}
            title="Sign in to take today's picture"
            description="The time has come. Sign in to share a photo from wherever you are."
            actionLabel="Sign in to take a picture"
          />
        ) : todayPost ? (
          <section className="panel daily-picture-shared">
            <div className="daily-picture-shared-heading">
              <p className="eyebrow">Today&apos;s Daily Picture</p>
              <h2>Your picture is in.</h2>
              <p className="muted">
                Shared at {formatDailyPictureTime(todayPost.sharedAt)}, {formatMinutesAfterNotification(sharedMinutesAfterNotification)} after the notification. A new time is picked tomorrow.
              </p>
            </div>
            {sharedImageUrl ? (
              <DailyPicturePhotoView
                src={sharedImageUrl}
                alt={`Today's Daily Picture from ${displayName}`}
                className="daily-picture-preview daily-picture-shared-photo"
                buttonClassName="daily-picture-shared-photo-button"
              />
            ) : null}
            {todayPost.caption ? (
              <p className="daily-picture-shared-caption"><LinkedText text={todayPost.caption} /></p>
            ) : null}
          </section>
        ) : (
          <section className="panel daily-picture-capture">
            <div className="daily-picture-capture-head">
              <div>
                <p className="eyebrow">It&apos;s time</p>
                <h2>Take a picture from wherever you are.</h2>
                <p className="muted">
                  Today&apos;s notification arrived at {timeLabel}. Share what is in front
                  of you right now.
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept="image/*"
              capture="environment"
              tabIndex={-1}
              aria-hidden="true"
              onChange={handlePhotoChange}
            />
            <button
              ref={pickerButtonRef}
              className="daily-picture-picker"
              type="button"
              aria-haspopup={mobileDevice === false ? "dialog" : undefined}
              onClick={handlePickerClick}
            >
              <span className="daily-picture-picker-icon" aria-hidden="true">
                <DailyPictureCameraIcon size={30} />
              </span>
              <strong>{photo ? "Retake picture" : "Take today's picture"}</strong>
              <small>
                {mobileDevice === null
                  ? "Use your camera or capture a screenshot."
                  : mobileDevice
                    ? "Opens your camera."
                    : "Open your camera or clip a screenshot."}
              </small>
            </button>

            {captureDialogOpen ? (
              <DailyPictureCaptureDialog
                onClose={closeCaptureDialog}
                onPhotoPicked={handleDialogPhoto}
              />
            ) : null}

            {photoError ? (
              <p className="daily-picture-error" role="alert">{photoError}</p>
            ) : null}

            {previewUrl ? (
              <img
                className="daily-picture-preview"
                src={previewUrl}
                alt="Selected Daily Picture preview"
              />
            ) : null}

            <label className="daily-picture-caption-field">
              <span>Caption <em>optional</em></span>
              <textarea
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                placeholder="Say where you are or what you see..."
                rows={3}
              />
            </label>

            <button
              className="primary-action daily-picture-submit"
              type="button"
              disabled={!photo}
              onClick={sharePicture}
            >
              Share today&apos;s picture
            </button>
          </section>
        )
      ) : (
        <section className="panel daily-picture-waiting">
          <div className="daily-picture-waiting-icon" aria-hidden="true">
            <DailyPictureCameraIcon size={26} />
          </div>
          <div>
            <p className="panel-label">Today&apos;s notification</p>
            <h2>{timeLabel}</h2>
            <p className="muted">
              {remainingCopy ? `${remainingCopy} ` : ""}
              Yesterday&apos;s pictures stay here until today&apos;s time.
            </p>
            {!user ? (
              <p className="daily-picture-waiting-signin">
                <Link href="/login">Sign in</Link> to take today&apos;s picture when it opens.
              </p>
            ) : null}
          </div>
        </section>
      )}

      <FollowedResponsesSection
        isOpen={daily.isOpen}
        isShared={isShared}
        signedIn={Boolean(user)}
        timeLabel={timeLabel}
        responses={followedResponses}
      />

      {!daily.isOpen ? (
        <section className="daily-picture-gallery" aria-labelledby="yesterday-pictures-heading">
          <div className="daily-picture-gallery-heading">
            <div>
              <p className="eyebrow">Yesterday · {formatCalendarDate(daily.yesterdayDateKey)}</p>
              <h2 id="yesterday-pictures-heading">Yesterday&apos;s pictures</h2>
            </div>
            <span className="muted">{yesterdayPictures.length} pictures</span>
          </div>

          <div className="daily-picture-grid">
            {yesterdayPictures.map((picture) => {
              const person = demoPeople.find((entry) => entry.userId === picture.userId);
              const isViewer = Boolean(user && picture.userId === user.id);
              const pictureName =
                isViewer && profileDisplayName ? profileDisplayName : picture.displayName;

              return (
                <article key={picture.id} className="daily-picture-card">
                  <DailyPicturePhotoView
                    src={picture.imageUrl}
                    alt={picture.alt}
                    className="daily-picture-card-photo"
                    loading="lazy"
                  />
                  <div className="daily-picture-card-body">
                    <ProfileAvatar
                      className="avatar daily-picture-avatar"
                      userId={picture.userId}
                      fallback={isViewer && user ? user.avatar : picture.avatar}
                    />
                    <div className="daily-picture-card-copy">
                      <div className="daily-picture-author-line">
                        <strong
                          style={isViewer ? { color: profileNameColorStyles[nameColor] } : undefined}
                        >
                          <PersonLink userId={picture.userId}>{pictureName}</PersonLink>
                        </strong>
                        {person?.verified ? (
                          <VerifiedSeal
                            className="comment-verified-seal"
                            variant={person.verificationType ?? "standard"}
                            userId={person.userId}
                          />
                        ) : null}
                      </div>
                      <p className="daily-picture-caption"><LinkedText text={picture.caption} /></p>
                      <p className="daily-picture-timing">
                        Posted {formatMinutesAfterNotification(picture.minutesAfterNotification)} after the notification.
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
