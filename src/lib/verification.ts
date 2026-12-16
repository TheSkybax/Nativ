import type { VerificationSealVariant } from "@/components/verified-seal";

/** The title each verification badge shows in the app. */
export const VERIFICATION_BADGE_TITLES: Record<VerificationSealVariant, string> = {
  founder: "Founder",
  standard: "Verified",
  creator: "Verified Creator"
};

export function getVerificationBadgeTitle(variant: VerificationSealVariant = "standard") {
  return VERIFICATION_BADGE_TITLES[variant];
}

/**
 * The date each verified demo account got its seal. The badge tooltip shows
 * this date, so a badge says what it is and when it was issued.
 */
const verificationIssuedAt: Record<string, string> = {
  "user-1": "2024-08-18T00:00:00Z",
  "user-3": "2023-07-14T00:00:00Z",
  "user-5": "2023-03-09T00:00:00Z",
  "liker-elena": "2025-05-22T00:00:00Z",
  "liker-dani": "2024-10-03T00:00:00Z",
  "liker-paper": "2025-01-17T00:00:00Z"
};

const issuedFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});

/** Returns "August 2024", or null when the account has no recorded date. */
export function getVerificationIssuedLabel(userId: string | undefined) {
  const issuedAt = userId ? verificationIssuedAt[userId] : undefined;
  return issuedAt ? issuedFormatter.format(new Date(issuedAt)) : null;
}
