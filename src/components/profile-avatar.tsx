"use client";

import { useProfileAvatarImage } from "./profile-avatar-context";

/**
 * Shows initials until a saved picture exists. Pass `userId` to resolve the
 * picture stored for that account, or `image` to preview an unsaved picture.
 */
export function ProfileAvatar({
  userId,
  image,
  fallback,
  className = "avatar",
  alt = "",
  ariaHidden = false
}: {
  userId?: string;
  /** An explicit picture. Null forces the initials fallback while editing. */
  image?: string | null;
  fallback: string;
  className?: string;
  alt?: string;
  ariaHidden?: boolean;
}) {
  const savedImage = useProfileAvatarImage(userId);
  const resolvedImage = image !== undefined ? image : savedImage;

  if (!resolvedImage) {
    return (
      <span className={className} aria-hidden={ariaHidden || undefined}>
        {fallback}
      </span>
    );
  }

  return (
    <span
      className={`${className} has-image`}
      aria-hidden={ariaHidden || undefined}
    >
      <img src={resolvedImage} alt={alt} />
    </span>
  );
}
