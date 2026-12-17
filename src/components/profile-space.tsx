"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { BadgeIcon } from "@/components/badge-icon";
import { DailyPicturePhotoView } from "@/components/daily-picture-photo";
import { useDailyPicture } from "@/components/daily-picture-provider";
import { useFollow } from "@/components/follow-provider";
import { PeopleDialog } from "@/components/people-dialog";
import { ProfileMusicChoices } from "@/components/profile-music-choices";
import { ProfileMusicPlayer } from "@/components/profile-music-player";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { VerifiedSeal } from "@/components/verified-seal";
import { FeedPostCard } from "@/components/feed-post-card";
import { LinkedText } from "@/components/linked-text";
import { PersonLink } from "@/components/person-link";
import { usePostMutations } from "@/components/post-mutations-provider";
import {
  getBadge,
  getLockedProfileBadges,
  getProfileCosmeticStatus,
  getVisibleProfileCosmeticOptions,
  type BackgroundName,
  type ProfileCosmeticEligibility,
  type ProfileCosmeticStatus,
  type ProfileCosmeticUnlock,
  type ProfilePanelColor,
  profileCardsColorOptions,
  profileHeaderBackgroundOptions,
  profileNameColorOptions,
  profilePanelColorOptions,
  profileNameColorStyles,
  type BadgeSlug,
  type MusicMood,
  type ProfileColorOption,
  type ProfileCustomization
} from "@/lib/personalization";
import { getProfileMusicTrack } from "@/lib/profile-music";
import {
  readProfileMusicPreference,
  writeProfileMusicPreference
} from "@/lib/profile-music-storage";
import { getAccountNameMode } from "@/lib/account-settings";
import { getVerificationBadgeTitle } from "@/lib/verification";
import { createProfileEditState, profileEditReducer } from "@/lib/profile-edit";
import { getProfileConnections } from "@/lib/profile-connections";
import {
  formatMinutesAfterNotification,
  getProfileDailyPhoto,
  todayResponses
} from "@/lib/daily-picture";
import { hasDeletedPostInChain, isRepostByViewer } from "@/lib/post-reposts";
import type { ProfileAccount, ProfileBadge, ProfileRecord } from "@/lib/demo-profiles";
import { canViewPostForViewer } from "@/lib/social-rules";
type ProfilePostFilter = "posts" | "reposts" | "all";
type ActiveBadgeDrag = {
  slug: BadgeSlug;
  left: number;
  top: number;
  width: number;
  height: number;
};

const PROFILE_POSTS_PAGE_SIZE = 5;

function formatConnectionCount(shown: number, total: number, noun: string) {
  if (total <= 0 || shown === total) {
    return `${total.toLocaleString("en-US")} ${noun}`;
  }
  return `${shown.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} ${noun}`;
}

const profilePanelBackgrounds: Record<ProfilePanelColor, string> = {
  default: "var(--surface-primary)",
  "red-tint": "var(--profile-panel-red-tint)",
  "red-solid": "var(--profile-panel-red-solid)",
  "orange-tint": "var(--profile-panel-orange-tint)",
  "orange-solid": "var(--profile-panel-orange-solid)",
  "yellow-tint": "var(--profile-panel-yellow-tint)",
  "yellow-solid": "var(--profile-panel-yellow-solid)",
  "green-tint": "var(--profile-panel-green-tint)",
  "green-solid": "var(--profile-panel-green-solid)",
  "blue-tint": "var(--profile-panel-blue-tint)",
  "blue-solid": "var(--profile-panel-blue-solid)",
  "purple-tint": "var(--profile-panel-purple-tint)",
  "purple-solid": "var(--profile-panel-purple-solid)",
  midnight: "#182a45",
  "promotion-preview": "var(--profile-panel-green-tint)"
};

function orderBadgesBySlugs(badges: ProfileBadge[], orderedSlugs: readonly string[]) {
  const badgesBySlug = new Map<string, ProfileBadge>(badges.map((badge) => [badge.slug, badge]));
  const ordered = orderedSlugs.flatMap((slug) => {
    const badge = badgesBySlug.get(slug);
    return badge ? [badge] : [];
  });
  const orderedSet = new Set(ordered.map((badge) => badge.slug));
  return [...ordered, ...badges.filter((badge) => !orderedSet.has(badge.slug))];
}

function getBadgeLayoutRect(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const transform = getComputedStyle(element).transform;
  if (transform === "none") {
    return rect;
  }

  const matrix = new DOMMatrixReadOnly(transform);
  return new DOMRect(rect.left - matrix.m41, rect.top - matrix.m42, rect.width, rect.height);
}

function getBadgeDropTarget(
  badges: Array<{ element: HTMLElement; slug: string }>,
  clientX: number,
  clientY: number,
  draggedSlug?: string,
  orderedSlugs?: readonly string[],
  draggedWidth = 0,
  draggedHeight = 0
) {
  const candidates = badges.flatMap(({ element, slug }) => {
    const bounds = getBadgeLayoutRect(element);
    const centerX = (bounds.left + bounds.right) / 2;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const deltaX = clientX - centerX;
    const deltaY = clientY - centerY;
    const draggedLeft = clientX - draggedWidth / 2;
    const draggedRight = clientX + draggedWidth / 2;
    const draggedTop = clientY - draggedHeight / 2;
    const draggedBottom = clientY + draggedHeight / 2;
    const overlapWidth = Math.max(0, Math.min(draggedRight, bounds.right) - Math.max(draggedLeft, bounds.left));
    const overlapHeight = Math.max(0, Math.min(draggedBottom, bounds.bottom) - Math.max(draggedTop, bounds.top));
    const overlapArea = overlapWidth * overlapHeight;
    if (overlapArea === 0 || !orderedSlugs) {
      return [];
    }

    const targetIndex = orderedSlugs.indexOf(slug);
    if (targetIndex < 0) {
      return [];
    }

    return [{
      slug,
      targetIndex,
      overlapArea,
      distance: deltaX * deltaX + deltaY * deltaY
    }];
  });

  return candidates.sort((left, right) => right.overlapArea - left.overlapArea || left.distance - right.distance)[0] ?? null;
}

const backgroundStyles: Record<BackgroundName, string> = {
  forest: "var(--profile-header-default-gradient)",
  sunset: "var(--profile-header-sunset-gradient)",
  aurora: "var(--profile-header-aurora-gradient)",
  lavender: "var(--profile-header-lavender-gradient)",
  founder: "var(--profile-header-founder-gradient)",
  "gradient-red": "var(--profile-header-red-gradient)",
  "gradient-orange": "var(--profile-header-orange-gradient)",
  "gradient-yellow": "var(--profile-header-yellow-gradient)",
  "gradient-green": "var(--profile-header-green-gradient)",
  "gradient-blue": "var(--profile-header-blue-gradient)",
  "gradient-purple": "var(--profile-header-purple-gradient)",
  "gradient-event-preview": "linear-gradient(135deg, #183f4c 0%, #397365 100%)"
};

function ColorChoiceGroup<T extends string>({
  label,
  options,
  selected,
  eligibility,
  developerPreview,
  onSelect
}: {
  label: string;
  options: readonly ProfileColorOption<T>[];
  selected: T;
  eligibility: ProfileCosmeticEligibility;
  developerPreview: boolean;
  onSelect: (value: T, status: ProfileCosmeticStatus) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visibleOptions = getVisibleProfileCosmeticOptions(options, eligibility, developerPreview);
  const selectedOption = visibleOptions.find((option) => option.value === selected);
  const sectionId = `customization-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  function getUnlockDescription(unlock: ProfileCosmeticUnlock | undefined) {
    if (!unlock) {
      return "";
    }

    switch (unlock.method) {
      case "earned-badge":
        return `Requires ${getBadge(unlock.badgeSlug).label}`;
      case "event-eligibility":
        return "Requires event eligibility";
      case "free-promotion":
        return "Requires an explicit free promotion grant";
      case "account-age":
        return `Requires an account age of ${unlock.days} days`;
    }
  }

  return (
    <fieldset className="customization-color-group">
      <legend>
        <button
          className="customization-color-group-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls={`${sectionId}-options`}
          onClick={() => setExpanded(!expanded)}
        >
          <span>{label}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={expanded ? "m3 10 5-5 5 5" : "m3 6 5 5 5-5"} />
          </svg>
        </button>
      </legend>
      {!expanded && selectedOption ? (
        <div className="customization-color-group-selection">
          <span className="customization-color-swatch" style={{ background: selectedOption.swatch }} aria-hidden="true" />
          <span>{selectedOption.label}</span>
          {developerPreview ? (
            <small className={`customization-option-status status-${getProfileCosmeticStatus(selectedOption, eligibility)}`}>
              {getProfileCosmeticStatus(selectedOption, eligibility)}
            </small>
          ) : null}
        </div>
      ) : null}
      <div id={`${sectionId}-options`} className="customization-color-options" hidden={!expanded}>
        {visibleOptions.map((option) => {
          const status = getProfileCosmeticStatus(option, eligibility);
          const unlocked = status === "available";
          const statusLabel = status === "unreleased" ? "Unreleased" : status === "locked" ? "Locked" : "Available";
          const unlockDescription = getUnlockDescription(option.unlock);
          const accessibleStatus = developerPreview
            ? `, ${statusLabel.toLowerCase()}${unlockDescription ? `; ${unlockDescription}` : ""}`
            : "";
          return (
            <button
              key={option.value}
              className={`customization-color-option${developerPreview ? ` is-${status}` : ""}`}
              data-cosmetic-status={developerPreview ? status : undefined}
              type="button"
              aria-label={`${option.label}${accessibleStatus}`}
              aria-pressed={selected === option.value}
              disabled={!unlocked && !developerPreview}
              onClick={() => onSelect(option.value, status)}
            >
              <span className="customization-color-swatch" style={{ background: option.swatch }} aria-hidden="true" />
              <span>{option.label}</span>
              {developerPreview ? (
                <>
                  <small className={`customization-option-status status-${status}`}>{statusLabel}</small>
                  {unlockDescription ? <small className="customization-option-requirement">{unlockDescription}</small> : null}
                </>
              ) : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ProfileSpace({
  viewer,
  profiles,
  developerCosmeticsPreview,
  initialViewedAccountId
}: {
  viewer: ProfileAccount;
  profiles: ProfileRecord[];
  developerCosmeticsPreview: boolean;
  initialViewedAccountId?: string;
}) {
  const router = useRouter();
  const {
    nameColor: sharedNameColor,
    setNameColor: setSharedNameColor,
    displayName: sharedDisplayName
  } = useProfileAppearance();
  const {
    followedUserIds,
    isFollowing,
    toggleFollow,
    followingCount,
    followerCount
  } = useFollow();
  const daily = useDailyPicture();
  const viewerProfile =
    profiles.find((profile) => profile.account.id === viewer.id) ?? profiles[0];
  const viewedAccountId = initialViewedAccountId ?? viewer.id;
  const viewedProfile =
    profiles.find((profile) => profile.account.id === viewedAccountId) ??
    viewerProfile;
  const isOwner = viewedProfile.account.id === viewer.id;
  const followsViewedProfile = !isOwner && isFollowing(viewedProfile.account.id);
  const [followerCountExpanded, setFollowerCountExpanded] = useState(false);
  const [connectionList, setConnectionList] = useState<"following" | "followers" | null>(null);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [developerCatalogVisible, setDeveloperCatalogVisible] = useState(false);
  const [profileCustomization, setProfileCustomization] = useState(
    viewerProfile.customization
  );
  const [profileMusicPreference, setProfileMusicPreference] = useState<{
    profileId: string;
    mood: MusicMood | null;
  } | null>(null);
  const [musicPromptActive, setMusicPromptActive] = useState(false);
  const [developerPreviewCustomization, setDeveloperPreviewCustomization] = useState<Partial<ProfileCustomization>>({});
  const [profilePostFilter, setProfilePostFilter] = useState<ProfilePostFilter>("all");
  const [visibleProfilePostCount, setVisibleProfilePostCount] = useState(PROFILE_POSTS_PAGE_SIZE);
  const [ownDailyPhotoUrl, setOwnDailyPhotoUrl] = useState<string | null>(null);
  const customizationPanelRef = useRef<HTMLElement | null>(null);
  const followingStatRef = useRef<HTMLButtonElement | null>(null);
  const followersStatRef = useRef<HTMLButtonElement | null>(null);
  const badgeGridRef = useRef<HTMLDivElement | null>(null);
  const previousBadgePositionsRef = useRef<Map<string, DOMRect> | null>(null);
  const pendingBadgeDragRef = useRef<{
    slug: BadgeSlug;
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    originalOrder: string[];
    currentOrder: string[];
    started: boolean;
  } | null>(null);
  const suppressBadgeClickRef = useRef(false);
  const [badgeReorderAnnouncement, setBadgeReorderAnnouncement] = useState("");
  const [activeBadgeDrag, setActiveBadgeDrag] = useState<ActiveBadgeDrag | null>(null);
  const postMutations = usePostMutations();
  const { localPosts, repostPost } = postMutations;
  const [activeBadgeSlug, setActiveBadgeSlug] = useState<string | null>(null);
  const [hoveredBadgeSlug, setHoveredBadgeSlug] = useState<string | null>(null);
  const [isBadgePopupClosing, setIsBadgePopupClosing] = useState(false);
  const [profileEdit, dispatchProfileEdit] = useReducer(
    profileEditReducer,
    {
      displayName: sharedDisplayName ?? viewerProfile.account.displayName,
      bio: viewerProfile.account.bio,
      visibleBadgeSlugs: viewerProfile.badges.map((badge) => badge.slug)
    },
    createProfileEditState
  );
  const profileEditRef = useRef(profileEdit);
  profileEditRef.current = profileEdit;
  const { editing } = profileEdit;
  const account = isOwner
    ? { ...viewerProfile.account, ...profileEdit.saved }
    : viewedProfile.account;
  const profileDailyPhoto = getProfileDailyPhoto({
    isOpen: daily.isOpen,
    isOwner,
    viewerHasShared: daily.todayPost !== null,
    followsViewedProfile,
    ownPost: daily.todayPost,
    ownImageUrl: ownDailyPhotoUrl,
    ownDisplayName: account.displayName,
    opensAt: daily.opensAt,
    response: todayResponses.find((picture) => picture.userId === viewedProfile.account.id) ?? null
  });
  const ownerNameMode = getAccountNameMode(viewerProfile.account);
  const earnedBadges = viewedProfile.badges;
  const visibleBadgeSlugs = isOwner
    ? profileEdit.saved.visibleBadgeSlugs
    : viewedProfile.visibleBadgeSlugs;
  const displayedBadges = orderBadgesBySlugs(
    viewedProfile.badges.filter((badge) => visibleBadgeSlugs.includes(badge.slug)),
    visibleBadgeSlugs
  );
  const profileBadges =
    isOwner && editing
      ? orderBadgesBySlugs(viewerProfile.badges, profileEdit.draft.visibleBadgeSlugs)
      : displayedBadges;
  const filteredProfilePosts = (isOwner ? [...localPosts, ...viewerProfile.posts] : viewedProfile.posts)
    .map((post) => postMutations.resolvePost(post))
    .filter((post) => !hasDeletedPostInChain(post, postMutations.isDeleted))
    .filter((post) => {
      const isRepost = isRepostByViewer(post, viewedProfile.account.id);
      if (profilePostFilter === "reposts") {
        return isRepost;
      }
      if (profilePostFilter === "posts") {
        return !isRepost;
      }
      return true;
    })
    .filter((post) => canViewPostForViewer(post, viewer, followedUserIds));
  const visibleProfilePosts = filteredProfilePosts.slice(0, visibleProfilePostCount);
  const hasMoreProfilePosts = visibleProfilePosts.length < filteredProfilePosts.length;
  const activeBadge = earnedBadges.find((badge) => badge.slug === activeBadgeSlug);
  const hoveredBadge = activeBadgeDrag ? undefined : earnedBadges.find((badge) => badge.slug === hoveredBadgeSlug);
  const draggedBadge = activeBadgeDrag ? viewedProfile.badges.find((badge) => badge.slug === activeBadgeDrag.slug) : undefined;
  const earnedBadgeSlugs = viewerProfile.badges.map((badge) => badge.slug);
  const lockedBadges = getLockedProfileBadges(earnedBadgeSlugs);
  const cosmeticEligibility: ProfileCosmeticEligibility = {
    earnedBadgeSlugs,
    accountAgeDays: viewerProfile.accountAgeDays
  };
  const profileMusicPreferenceReady =
    profileMusicPreference?.profileId === viewedProfile.account.id;
  const storedMusicMood = profileMusicPreferenceReady
    ? profileMusicPreference.mood
    : null;
  const displayCustomization = isOwner
    ? {
        ...profileCustomization,
        nameColor: sharedNameColor,
        musicMood: storedMusicMood ?? profileCustomization.musicMood,
        ...developerPreviewCustomization
      }
    : {
        ...viewedProfile.customization,
        musicMood: storedMusicMood ?? viewedProfile.customization.musicMood
      };
  const bannerBackground = backgroundStyles[displayCustomization.background];
  const nameColor = profileNameColorStyles[displayCustomization.nameColor];
  const profileMusicTrack = profileMusicPreferenceReady
    ? getProfileMusicTrack(displayCustomization.musicMood)
    : null;
  const followingTotal = followingCount(account.following, account.id);
  const followerTotal = followerCount(account.followers, account.id);
  const verifiedFollowerTotal = account.verifiedFollowers ?? 0;
  const displayedPostCount = account.posts + (isOwner ? localPosts.length : 0);
  const postsHref =
    displayedPostCount > 0
      ? `/profile/posts?user=${encodeURIComponent(account.id)}`
      : null;
  const profileConnections = useMemo(
    () => getProfileConnections(viewedProfile.account),
    [viewedProfile]
  );
  const connectionPeople =
    connectionList === "following"
      ? profileConnections.following
      : connectionList === "followers"
        ? followerCountExpanded
          ? profileConnections.followers
          : profileConnections.verifiedFollowers
        : [];
  const connectionTitle =
    connectionList === "following"
      ? "Following"
      : followerCountExpanded
        ? "Followers"
        : "Verified followers";
  const connectionCountLabel =
    connectionList === "following"
      ? formatConnectionCount(profileConnections.following.length, followingTotal, "following")
      : followerCountExpanded
        ? formatConnectionCount(profileConnections.followers.length, followerTotal, "followers")
        : formatConnectionCount(
            profileConnections.verifiedFollowers.length,
            verifiedFollowerTotal,
            "verified followers"
          );
  const connectionEmptyMessage =
    connectionList === "following"
      ? "No one is in this demo following list yet."
      : followerCountExpanded
        ? "No followers yet."
        : "No verified followers yet.";

  // The URL is the source of truth for which profile is open. View-only state
  // belongs to one profile, so reset filters, pagination, popups and the badge
  // drag when the viewed account changes; the owner's saved edit does not.
  useEffect(() => {
    setProfilePostFilter("all");
    setVisibleProfilePostCount(PROFILE_POSTS_PAGE_SIZE);
    setFollowerCountExpanded(false);
    setConnectionList(null);
    setActiveBadgeSlug(null);
    setHoveredBadgeSlug(null);
    setIsBadgePopupClosing(false);
    setActiveBadgeDrag(null);
    setBadgeReorderAnnouncement("");
    setIsCustomizing(false);
    setDeveloperCatalogVisible(false);
    setDeveloperPreviewCustomization({});
    setMusicPromptActive(false);
    pendingBadgeDragRef.current = null;
    suppressBadgeClickRef.current = false;
  }, [viewedProfile.account.id]);

  useEffect(() => {
    const profileId = viewedProfile.account.id;
    setProfileMusicPreference({
      profileId,
      mood: readProfileMusicPreference(profileId)
    });
  }, [viewedProfile.account.id]);

  useEffect(() => {
    if (!isOwner || !daily.todayPost) {
      setOwnDailyPhotoUrl(null);
      return;
    }

    const url = URL.createObjectURL(daily.todayPost.file);
    setOwnDailyPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [daily.todayPost, isOwner]);

  function goToOwnProfile() {
    router.push("/profile");
  }

  function saveProfileEdit() {
    if (!isOwner) {
      return;
    }

    dispatchProfileEdit({ type: "save" });
  }

  function closeConnections() {
    const trigger =
      connectionList === "following"
        ? followingStatRef.current
        : followersStatRef.current;
    setConnectionList(null);
    trigger?.focus();
  }

  function chooseCosmetic<K extends keyof ProfileCustomization>(
    key: K,
    value: ProfileCustomization[K],
    status: ProfileCosmeticStatus
  ) {
    if (status === "available") {
      setProfileCustomization((current) => ({ ...current, [key]: value }));
      setDeveloperPreviewCustomization((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      return;
    }

    setDeveloperPreviewCustomization((current) => ({ ...current, [key]: value }));
  }

  function chooseProfileMusic(musicMood: MusicMood) {
    chooseCosmetic("musicMood", musicMood, "available");
    setProfileMusicPreference({
      profileId: viewedProfile.account.id,
      mood: musicMood
    });
    writeProfileMusicPreference(viewedProfile.account.id, musicMood);
  }

  function startProfileMusicSetup() {
    setMusicPromptActive(true);
    setIsCustomizing(true);
  }

  function finishCustomization() {
    setIsCustomizing(false);
    setDeveloperCatalogVisible(false);
    setDeveloperPreviewCustomization({});
    setMusicPromptActive(false);
  }

  function selectProfilePostFilter(filter: ProfilePostFilter) {
    setProfilePostFilter(filter);
    setVisibleProfilePostCount(PROFILE_POSTS_PAGE_SIZE);
  }

  function captureBadgePositions() {
    const grid = badgeGridRef.current;
    if (!grid) {
      return;
    }

    previousBadgePositionsRef.current = new Map(
      Array.from(grid.querySelectorAll<HTMLElement>("[data-badge-slug]"))
        .flatMap((element) => element.dataset.badgeSlug
          ? [[element.dataset.badgeSlug, getBadgeLayoutRect(element)] as const]
          : [])
    );
  }

  function isEarnedBadgeSlug(slug: string): slug is BadgeSlug {
    return viewerProfile.badges.some((badge) => badge.slug === slug);
  }

  function moveBadgeToIndex(slug: BadgeSlug, targetIndex: number, announce = true) {
    const activeDrag = pendingBadgeDragRef.current;
    const currentOrder = activeDrag?.slug === slug
      ? activeDrag.currentOrder
      : profileEditRef.current.draft.visibleBadgeSlugs;
    if (!currentOrder.includes(slug) || targetIndex < 0 || targetIndex >= currentOrder.length) {
      return;
    }

    captureBadgePositions();
    const orderedSlugs = [...currentOrder];
    orderedSlugs.splice(orderedSlugs.indexOf(slug), 1);
    orderedSlugs.splice(targetIndex, 0, slug);
    if (orderedSlugs.every((currentSlug, index) => currentSlug === currentOrder[index])) {
      previousBadgePositionsRef.current = null;
      return;
    }
    if (activeDrag?.slug === slug) {
      activeDrag.currentOrder = orderedSlugs;
    }
    dispatchProfileEdit({ type: "reorder-badge", slug, targetIndex });
    if (announce) {
      setBadgeReorderAnnouncement(`${getBadge(slug).label} moved to position ${targetIndex + 1} of ${orderedSlugs.length}.`);
    }
  }

  function moveBadgeByOffset(slug: BadgeSlug, offset: -1 | 1) {
    const currentIndex = profileEdit.draft.visibleBadgeSlugs.indexOf(slug);
    const targetIndex = currentIndex + offset;
    if (targetIndex >= 0 && targetIndex < profileEdit.draft.visibleBadgeSlugs.length) {
      moveBadgeToIndex(slug, targetIndex);
    }
  }

  function startBadgePointerDrag(event: PointerEvent<HTMLDivElement>, slug: BadgeSlug, selected: boolean) {
    if (!isOwner || !editing || !selected || !event.isPrimary || event.button !== 0 || (event.target as Element).closest(".badge-reorder-actions")) {
      return;
    }

    const bounds = getBadgeLayoutRect(event.currentTarget);
    const originalOrder = [...profileEditRef.current.draft.visibleBadgeSlugs];
    pendingBadgeDragRef.current = {
      slug,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top,
      width: bounds.width,
      height: bounds.height,
      originalOrder,
      currentOrder: [...originalOrder],
      started: false
    };

    const handlePointerMove = (pointerEvent: globalThis.PointerEvent) => {
      const drag = pendingBadgeDragRef.current;
      if (!drag || drag.pointerId !== pointerEvent.pointerId) {
        return;
      }

      if (!drag.started && Math.hypot(pointerEvent.clientX - drag.startX, pointerEvent.clientY - drag.startY) < 5) {
        return;
      }

      pointerEvent.preventDefault();
      drag.started = true;
      setActiveBadgeDrag({
        slug: drag.slug,
        left: pointerEvent.clientX - drag.offsetX,
        top: pointerEvent.clientY - drag.offsetY,
        width: drag.width,
        height: drag.height
      });

      const currentOrder = drag.currentOrder;
      const otherBadges = Array.from(badgeGridRef.current?.querySelectorAll<HTMLElement>("[data-badge-slug]") ?? [])
        .filter((element) => currentOrder.includes(element.dataset.badgeSlug ?? ""))
        .flatMap((element) => {
          const badgeSlug = element.dataset.badgeSlug;
          return badgeSlug && currentOrder.includes(badgeSlug)
            ? [{ element, slug: badgeSlug }]
            : [];
        })
        .sort((left, right) => currentOrder.indexOf(left.slug) - currentOrder.indexOf(right.slug));
      const hoveredBadge = getBadgeDropTarget(
        otherBadges,
        pointerEvent.clientX - drag.offsetX + drag.width / 2,
        pointerEvent.clientY - drag.offsetY + drag.height / 2,
        drag.slug,
        currentOrder,
        drag.width,
        drag.height
      );
      if (hoveredBadge) {
        moveBadgeToIndex(drag.slug, hoveredBadge.targetIndex, false);
      }
    };

    const finishPointerDrag = (pointerEvent: globalThis.PointerEvent, cancelled = false) => {
      const drag = pendingBadgeDragRef.current;
      if (!drag || drag.pointerId !== pointerEvent.pointerId) {
        return;
      }

      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishPointerDrag);
      window.removeEventListener("pointercancel", handlePointerCancel);
      if (drag.started) {
        const currentOrder = drag.currentOrder;
        const selectedBadges = Array.from(badgeGridRef.current?.querySelectorAll<HTMLElement>("[data-badge-slug]") ?? [])
          .filter((element) => currentOrder.includes(element.dataset.badgeSlug ?? ""))
          .flatMap((element) => {
            const badgeSlug = element.dataset.badgeSlug;
            return badgeSlug && currentOrder.includes(badgeSlug)
              ? [{ element, slug: badgeSlug }]
              : [];
          })
          .sort((left, right) => currentOrder.indexOf(left.slug) - currentOrder.indexOf(right.slug));
        const finalTarget = cancelled ? null : getBadgeDropTarget(
          selectedBadges,
          pointerEvent.clientX - drag.offsetX + drag.width / 2,
          pointerEvent.clientY - drag.offsetY + drag.height / 2,
          drag.slug,
          currentOrder,
          drag.width,
          drag.height
        );
        if (finalTarget) {
          moveBadgeToIndex(drag.slug, finalTarget.targetIndex, false);
          setBadgeReorderAnnouncement(`${getBadge(drag.slug).label} moved to position ${finalTarget.targetIndex + 1} of ${currentOrder.length}.`);
        } else if (currentOrder.some((badgeSlug, index) => badgeSlug !== drag.originalOrder[index])) {
          captureBadgePositions();
          dispatchProfileEdit({ type: "restore-badge-order", slugs: drag.originalOrder });
        }

        suppressBadgeClickRef.current = true;
        setActiveBadgeDrag(null);
        window.setTimeout(() => {
          suppressBadgeClickRef.current = false;
        }, 0);
      }
      pendingBadgeDragRef.current = null;
    };
    const handlePointerCancel = (pointerEvent: globalThis.PointerEvent) => finishPointerDrag(pointerEvent, true);

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", finishPointerDrag);
    window.addEventListener("pointercancel", handlePointerCancel);
  }

  useLayoutEffect(() => {
    const previousPositions = previousBadgePositionsRef.current;
    previousBadgePositionsRef.current = null;
    if (!previousPositions || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    badgeGridRef.current?.querySelectorAll<HTMLElement>("[data-badge-slug]:not(.badge-tile-wrap-dragging)").forEach((element) => {
      const previousPosition = previousPositions.get(element.dataset.badgeSlug ?? "");
      if (!previousPosition) {
        return;
      }

      const nextPosition = getBadgeLayoutRect(element);
      const offsetX = previousPosition.left - nextPosition.left;
      const offsetY = previousPosition.top - nextPosition.top;
      if (offsetX === 0 && offsetY === 0) {
        return;
      }

      element.animate(
        [
          { transform: `translate(${offsetX}px, ${offsetY}px)` },
          { transform: "translate(0, 0)" }
        ],
        { duration: 260, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" }
      );
    });
  }, [profileEdit.draft.visibleBadgeSlugs]);

  useEffect(() => {
    if (!isCustomizing) {
      return;
    }

    const target = musicPromptActive
      ? document.getElementById("profile-music-customization")
      : customizationPanelRef.current;
    target?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [isCustomizing, musicPromptActive]);

  // A saved Account settings name is the source of truth for the owner.
  useEffect(() => {
    if (!isOwner || !sharedDisplayName) {
      return;
    }

    dispatchProfileEdit({ type: "sync-display-name", displayName: sharedDisplayName });
  }, [isOwner, sharedDisplayName]);

  useEffect(() => {
    if (!activeBadgeSlug) {
      return;
    }

    const timeout = window.setTimeout(() => setIsBadgePopupClosing(true), 3500);
    return () => window.clearTimeout(timeout);
  }, [activeBadgeSlug]);

  useEffect(() => {
    if (!isBadgePopupClosing) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setActiveBadgeSlug(null);
      setIsBadgePopupClosing(false);
    }, 160);
    return () => window.clearTimeout(timeout);
  }, [isBadgePopupClosing]);

  useEffect(() => {
    if (!activeBadgeSlug) {
      return;
    }

    const dismissOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(".badge-tile")) {
        return;
      }

      setIsBadgePopupClosing(true);
    };

    document.addEventListener("click", dismissOnOutsideClick);
    return () => document.removeEventListener("click", dismissOnOutsideClick);
  }, [activeBadgeSlug]);

  return (
    <div className="profile-page">
      {isOwner && !viewer.verified ? (
        <div className="profile-session-note" role="status">
          <strong>Unverified demo account</strong>
          <span>
            You can post, edit this profile, and customize your look. Verified-only
            posts and communities stay locked until the account is verified.
          </span>
        </div>
      ) : null}
      {!isOwner ? (
        <div className="profile-view-switcher" aria-label="Profile navigation">
          <span>Viewing <PersonLink userId={account.id}>@{account.username}</PersonLink></span>
          <button type="button" onClick={goToOwnProfile}>Back to my profile</button>
        </div>
      ) : null}

      <section
        className="profile-panel panel"
        data-profile-color={displayCustomization.profilePanelColor}
        style={{ "--profile-edit-field-background": profilePanelBackgrounds[displayCustomization.profilePanelColor] } as CSSProperties}
      >
        <div
          className="profile-banner"
          data-profile-header-theme={displayCustomization.background}
          style={{ background: bannerBackground }}
        >
          <div className="profile-header">
            <div className="avatar large">{account.avatar}</div>
            <div className="profile-heading-copy">
              <p className="eyebrow">{isOwner ? "My profile" : "Public profile"}</p>
              <h1 style={{ color: nameColor }}>
                <PersonLink userId={account.id} className="profile-display-name">{account.displayName}</PersonLink>
                {account.verified ? (
                  <VerifiedSeal className="profile-verified-seal" variant={account.verificationType ?? "standard"} userId={account.id} />
                ) : null}
              </h1>
              <p className="light-text">@{account.username}</p>
              {account.verified ? (
                <p className="profile-identity-status">
                  {account.verificationType === "creator" ? (
                    <span>{followerTotal.toLocaleString("en-US")} followers</span>
                  ) : account.verificationType === "founder" ? (
                    <span>{getVerificationBadgeTitle("founder")}</span>
                  ) : (
                    <span>{getVerificationBadgeTitle("standard")}</span>
                  )}
                </p>
              ) : null}
            </div>
            <div className="profile-actions">
              {isOwner ? (
                <>
                  {editing ? (
                    <button className="profile-action light-action" type="button" onClick={saveProfileEdit}>Save</button>
                  ) : (
                    <button className="profile-action light-action" type="button" onClick={() => dispatchProfileEdit({ type: "open" })}>Edit profile</button>
                  )}
                  <button
                    className="profile-action light-action"
                    type="button"
                    aria-expanded={isCustomizing}
                    aria-controls="profile-customization"
                    onClick={() => {
                      if (isCustomizing) {
                        finishCustomization();
                      } else {
                        setIsCustomizing(true);
                      }
                    }}
                  >
                    {isCustomizing ? "Done customizing" : "Customize"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    className={`profile-action light-action follow-action${followsViewedProfile ? " is-following" : ""}`}
                    type="button"
                    aria-pressed={followsViewedProfile}
                    aria-label={followsViewedProfile ? `Following ${account.displayName}` : `Follow ${account.displayName}`}
                    onClick={() => toggleFollow(account.id)}
                  >
                    {followsViewedProfile ? "Following" : "Follow"}
                  </button>
                  <button className="profile-action subtle-action" type="button">More</button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="profile-overview">
          <div className="profile-stats">
            {postsHref ? (
              <Link className="profile-stat-link" href={postsHref}>
                <strong>{displayedPostCount.toLocaleString("en-US")}</strong> Posts
              </Link>
            ) : (
              <span><strong>{displayedPostCount.toLocaleString("en-US")}</strong> Posts</span>
            )}
            <button
              ref={followingStatRef}
              className="profile-stat-link"
              type="button"
              aria-haspopup="dialog"
              onClick={() => setConnectionList("following")}
            >
              <strong>{followingTotal.toLocaleString("en-US")}</strong> Following
            </button>
            <div className="profile-follower-stat">
              <span className="profile-follower-count">
                <button
                  ref={followersStatRef}
                  className="profile-stat-link"
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setConnectionList("followers")}
                >
                  <strong>{verifiedFollowerTotal.toLocaleString("en-US")}</strong>{" "}
                  {followerCountExpanded ? "Verified / " : "Verified Followers"}
                  {followerCountExpanded ? (
                    <>
                      <strong>{followerTotal.toLocaleString("en-US")}</strong> total followers
                    </>
                  ) : null}
                </button>
                <button
                  className="profile-follower-toggle"
                  type="button"
                  aria-label={followerCountExpanded ? "Hide total follower count" : "Show total follower count"}
                  aria-expanded={followerCountExpanded}
                  onClick={() => setFollowerCountExpanded((expanded) => !expanded)}
                >
                  {followerCountExpanded ? "⌄" : "⌃"}
                </button>
              </span>
              <span className="profile-follower-demo">Demo counts</span>
            </div>
          </div>
          {profileMusicPreferenceReady ? (
            profileMusicTrack ? (
              <ProfileMusicPlayer track={profileMusicTrack} />
            ) : isOwner ? (
              <div className="profile-music profile-music-empty" role="group" aria-label="Profile music">
                <span className="profile-music-art is-muted" aria-hidden="true">♫</span>
                <span className="profile-music-copy">
                  <span className="profile-music-label">Profile music</span>
                  <strong className="profile-music-title">No track yet</strong>
                  <span className="profile-music-credit">Choose a royalty-free track for visitors.</span>
                </span>
                <button
                  className="profile-music-add"
                  type="button"
                  aria-label="Choose profile music"
                  onClick={startProfileMusicSetup}
                >
                  Add
                </button>
              </div>
            ) : null
          ) : null}
        </div>

        <div className="profile-content-grid">
          <section className="profile-about-card panel dark-panel" data-profile-color={displayCustomization.profileCardsColor}>
            <div className="profile-section-heading"><h2>About</h2>{isOwner && editing ? <span className="tag">Editing</span> : null}</div>
            {isOwner && editing ? (
              <>
                <div className="profile-edit-name-locked">
                  <span className="profile-edit-label">
                    {ownerNameMode === "creator" ? "Creator name" : "Public name"}
                  </span>
                  <strong className="profile-edit-locked-name">
                    {profileEdit.draft.displayName}
                    {account.verified ? (
                      <VerifiedSeal
                        className="profile-verified-seal"
                        variant={account.verificationType ?? "standard"}
                        userId={account.id}
                      />
                    ) : null}
                  </strong>
                  <p>
                    {ownerNameMode === "person"
                      ? "Verified people use a first name with a full last name or last initial."
                      : ownerNameMode === "creator"
                        ? "Verified Creators can keep a pseudonym."
                        : "You can use a pseudonym until your account is verified as a person."}
                  </p>
                </div>
                <label className="profile-edit-field">
                  About
                  <textarea
                    value={profileEdit.draft.bio}
                    onChange={(event) => dispatchProfileEdit({ type: "change", field: "bio", value: event.target.value })}
                    rows={4}
                  />
                </label>
                <div className="profile-edit-actions">
                  <button className="profile-action light-action" type="button" onClick={saveProfileEdit}>Save</button>
                  <button className="profile-action subtle-action" type="button" onClick={() => dispatchProfileEdit({ type: "cancel" })}>Cancel</button>
                </div>
              </>
            ) : (
              <p className="profile-bio"><LinkedText text={account.bio} /></p>
            )}
            <div className="profile-meta-row">
              <span>{account.joinedLabel}</span>
              {!isOwner ? <span>Public profile</span> : null}
            </div>
          </section>

          <section className="profile-badges-card panel dark-panel" data-profile-color={displayCustomization.profileCardsColor}>
            <div className="profile-section-heading">
              <h2>Badges</h2>
              <span className="muted">{earnedBadges.length} Total Badges</span>
            </div>
            <p className="badge-demo-note">Demo account dates, post totals, and badge assignments; event tracking is not connected.</p>
            {isOwner && editing ? (
              <>
                <p className="badge-edit-hint">Select badges to display, then drag selected badges to reorder them.</p>
                <p className="sr-only" aria-live="polite">{badgeReorderAnnouncement}</p>
              </>
            ) : null}
            <div className="badge-grid" ref={badgeGridRef}>
              {profileBadges
                .filter((badge) => !isOwner || editing || profileEdit.saved.visibleBadgeSlugs.includes(badge.slug))
                .map((badge) => {
                  const isSelected = profileEdit.draft.visibleBadgeSlugs.includes(badge.slug);
                  const selectable = isOwner && editing;
                  const selectedIndex = profileEdit.draft.visibleBadgeSlugs.indexOf(badge.slug);
                  const isBeingDragged = activeBadgeDrag?.slug === badge.slug;

                  return (
                    <div
                      key={badge.slug}
                      className={`badge-tile-wrap${selectable && isSelected ? " badge-tile-wrap-draggable" : ""}${isBeingDragged ? " badge-tile-wrap-dragging" : ""}`}
                      data-badge-slug={badge.slug}
                      onPointerDown={(event) => startBadgePointerDrag(event, badge.slug, isSelected)}
                      onMouseEnter={() => {
                        if (selectable) {
                          setHoveredBadgeSlug(badge.slug);
                        }
                      }}
                      onMouseLeave={() => {
                        if (selectable) {
                          setHoveredBadgeSlug(null);
                        }
                      }}
                      onFocusCapture={() => {
                        if (selectable) {
                          setHoveredBadgeSlug(badge.slug);
                        }
                      }}
                      onBlurCapture={(event) => {
                        if (selectable && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
                          setHoveredBadgeSlug(null);
                        }
                      }}
                    >
                      <button
                        className={`badge-tile ${selectable ? "badge-tile-selectable" : "badge-tile-informative"} ${selectable && isSelected ? "selected" : ""}`}
                        type="button"
                        aria-label={`${badge.label}: ${badge.description}${selectable ? ` (${isSelected ? "selected" : "not selected"})` : ""}`}
                        aria-pressed={selectable ? isSelected : undefined}
                        onClick={() => {
                          if (suppressBadgeClickRef.current) {
                            suppressBadgeClickRef.current = false;
                            return;
                          }
                          if (selectable) {
                            dispatchProfileEdit({
                              type: "toggle-badge",
                              slug: badge.slug,
                              visible: !isSelected
                            });
                          } else {
                            setActiveBadgeSlug(badge.slug);
                            setIsBadgePopupClosing(false);
                          }
                        }}
                      >
                        <BadgeIcon icon={badge.icon} category={badge.category} />
                        <strong>{badge.label}</strong>
                      </button>
                      {selectable && isSelected ? (
                        <div className="badge-reorder-actions" aria-label={`Reorder ${badge.label}`}>
                          <button
                            type="button"
                            aria-label={`Move ${badge.label} earlier`}
                            disabled={selectedIndex === 0}
                            onClick={() => moveBadgeByOffset(badge.slug, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${badge.label} later`}
                            disabled={selectedIndex === profileEdit.draft.visibleBadgeSlugs.length - 1}
                            onClick={() => moveBadgeByOffset(badge.slug, 1)}
                          >
                            ↓
                          </button>
                        </div>
                      ) : null}
                      {(selectable ? hoveredBadge?.slug === badge.slug : activeBadge?.slug === badge.slug) ? (
                        <div className={`badge-description-popup${selectable ? " edit-mode" : ""}${isBadgePopupClosing ? " closing" : ""}`} role={selectable ? "tooltip" : "status"} aria-live={selectable ? undefined : "polite"}>
                          <div>
                            <strong>{badge.label}</strong>
                            <p>{badge.description}</p>
                          </div>
                          {!selectable ? <button type="button" aria-label="Dismiss badge details" onClick={() => setIsBadgePopupClosing(true)}>×</button> : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
            </div>
            {activeBadgeDrag ? (
              <div
                className="badge-drag-overlay"
                aria-hidden="true"
                style={{
                  left: activeBadgeDrag.left,
                  top: activeBadgeDrag.top,
                  width: activeBadgeDrag.width,
                  height: activeBadgeDrag.height
                }}
              >
                {draggedBadge ? (
                  <div className="badge-tile badge-tile-selectable selected">
                    <BadgeIcon icon={draggedBadge.icon} category={draggedBadge.category} />
                    <strong>{draggedBadge.label}</strong>
                  </div>
                ) : null}
              </div>
            ) : null}
            {developerCosmeticsPreview && developerCatalogVisible ? (
              <div className="developer-badge-catalog" aria-label="Locked badge catalog">
                <h3>Locked badge catalog</h3>
                <div className="badge-grid">
                  {lockedBadges.map((badge) => (
                    <div key={badge.slug} className="badge-tile badge-tile-locked">
                      <BadgeIcon icon={badge.icon} category={badge.category} />
                      <strong>{badge.label}</strong>
                      <small className="developer-badge-description">{badge.description}</small>
                      <small>Locked</small>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        {profileDailyPhoto ? (
          <section
            className="profile-daily-photo panel dark-panel"
            data-profile-color={displayCustomization.profileCardsColor}
            aria-labelledby="profile-daily-photo-heading"
          >
            <div className="profile-section-heading">
              <div>
                <p className="eyebrow">Today</p>
                <h2 id="profile-daily-photo-heading">Daily Picture</h2>
              </div>
            </div>
            <div className={`profile-daily-photo-body${profileDailyPhoto.imageUrl ? "" : " is-copy-only"}`}>
              {profileDailyPhoto.imageUrl ? (
                <DailyPicturePhotoView
                  key={profileDailyPhoto.imageUrl}
                  src={profileDailyPhoto.imageUrl}
                  alt={profileDailyPhoto.alt}
                  className="profile-daily-photo-image"
                  buttonClassName="profile-daily-photo-button"
                />
              ) : null}
              <div className="profile-daily-photo-copy">
                {profileDailyPhoto.caption ? (
                  <p className="profile-daily-photo-caption">
                    <LinkedText text={profileDailyPhoto.caption} />
                  </p>
                ) : (
                  <p className="profile-daily-photo-caption muted">No caption.</p>
                )}
                <p className="profile-daily-photo-timing">
                  Posted {formatMinutesAfterNotification(profileDailyPhoto.minutesAfterNotification)} after the notification.
                </p>
                {profileDailyPhoto.isPhotoHidden ? (
                  <p className="profile-daily-photo-hidden">
                    This photo stays hidden until you post yours.{" "}
                    <Link href="/daily-picture">Take today&apos;s picture</Link>
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        <section className="profile-posts" aria-labelledby="profile-posts-heading">
            <div className="profile-section-heading">
              <h2 id="profile-posts-heading">Posts</h2>
            </div>
            {displayedPostCount > 1 ? (
              <p className="profile-post-sample muted">Post history is sampled in this prototype.</p>
            ) : null}
            <div className="profile-post-filters" role="group" aria-label="Filter profile posts">
              <button
                className={profilePostFilter === "posts" ? "active" : ""}
                type="button"
                aria-pressed={profilePostFilter === "posts"}
                onClick={() => selectProfilePostFilter("posts")}
              >
                Posts
              </button>
              <button
                className={profilePostFilter === "reposts" ? "active" : ""}
                type="button"
                aria-pressed={profilePostFilter === "reposts"}
                onClick={() => selectProfilePostFilter("reposts")}
              >
                Reposts
              </button>
              <button
                className={profilePostFilter === "all" ? "active" : ""}
                type="button"
                aria-pressed={profilePostFilter === "all"}
                onClick={() => selectProfilePostFilter("all")}
              >
                All posts
              </button>
            </div>
            <div className="feed-stack">
              {visibleProfilePosts.length === 0 ? (
                <div className="empty-state">
                  {isOwner
                    ? "No posts yet. Share something from the Following feed."
                    : "No public posts yet."}
                </div>
              ) : null}
              {visibleProfilePosts.map((post) => (
                <FeedPostCard
                  key={post.id}
                  post={post}
                  onRepost={isOwner ? repostPost : undefined}
                  canRepost={isOwner}
                  viewerId={viewer.id}
                  viewerVerificationType={viewer.verificationType ?? "standard"}
                />
              ))}
            </div>
            {hasMoreProfilePosts ? (
              <button
                className="profile-posts-more"
                type="button"
                onClick={() => setVisibleProfilePostCount((count) => count + PROFILE_POSTS_PAGE_SIZE)}
              >
                Show more posts
              </button>
            ) : visibleProfilePosts.length > 0 ? (
              <p className="profile-posts-end" role="status">No More Posts</p>
            ) : null}
          </section>

        {isOwner ? (
          <section
            className={`profile-customization panel dark-panel${isCustomizing ? " is-customizing" : ""}`}
            id="profile-customization"
            data-profile-color={displayCustomization.profilePanelColor}
            ref={customizationPanelRef}
          >
            <div className="profile-section-heading">
              <div><p className="eyebrow">Your look</p><h2>Customization</h2></div>
              <div className="customization-heading-actions">
                <span className="muted">Earned and chosen</span>
                {isCustomizing ? (
                  <button className="profile-action light-action customization-save" type="button" onClick={finishCustomization}>
                    Save
                  </button>
                ) : null}
              </div>
            </div>
            <div className="customization-preview-row">
              <button
                className="customization-header-preview customization-header-preview-button"
                type="button"
                aria-label="Open profile customization options"
                data-profile-header-theme={displayCustomization.background}
                style={{ background: bannerBackground }}
                onClick={() => setIsCustomizing(true)}
              >
                <div className="customization-header-identity">
                  <span className="customization-preview-avatar">{account.avatar}</span>
                  <span className="customization-preview-name">
                    <strong style={{ color: nameColor }}>{account.displayName}</strong>
                    {account.verified ? <VerifiedSeal className="profile-verified-seal" variant={account.verificationType ?? "standard"} userId={account.id} /> : null}
                  </span>
                </div>
                <div className="customization-header-actions" aria-hidden="true">
                  <span className="customization-preview-action">Edit profile</span>
                  <span className="customization-preview-action">Customize</span>
                </div>
              </button>
            </div>
            {isCustomizing ? (
              <>
                {developerCosmeticsPreview ? (
                  <button
                    className="profile-action subtle-action developer-catalog-toggle"
                    type="button"
                    aria-expanded={developerCatalogVisible}
                    aria-controls="developer-cosmetic-catalog"
                    onClick={() => {
                      if (developerCatalogVisible) {
                        setDeveloperPreviewCustomization({});
                      }
                      setDeveloperCatalogVisible(!developerCatalogVisible);
                    }}
                  >
                    {developerCatalogVisible ? "Hide locked options and badges" : "Show locked options and badges"}
                  </button>
                ) : null}
                <div className="customization-color-groups" id="developer-cosmetic-catalog">
                  <ColorChoiceGroup
                    label="Profile name"
                    options={profileNameColorOptions}
                    selected={displayCustomization.nameColor}
                    eligibility={cosmeticEligibility}
                    developerPreview={developerCosmeticsPreview && developerCatalogVisible}
                    onSelect={(nameColor, status) => {
                      chooseCosmetic("nameColor", nameColor, status);
                      if (status === "available") {
                        setSharedNameColor(nameColor);
                      }
                    }}
                  />
                  <ColorChoiceGroup
                    label="Profile header color and buttons"
                    options={profileHeaderBackgroundOptions}
                    selected={displayCustomization.background}
                    eligibility={cosmeticEligibility}
                    developerPreview={developerCosmeticsPreview && developerCatalogVisible}
                    onSelect={(background, status) => chooseCosmetic("background", background, status)}
                  />
                  <ColorChoiceGroup
                    label="Main profile panel"
                    options={profilePanelColorOptions}
                    selected={displayCustomization.profilePanelColor}
                    eligibility={cosmeticEligibility}
                    developerPreview={developerCosmeticsPreview && developerCatalogVisible}
                    onSelect={(profilePanelColor, status) => chooseCosmetic("profilePanelColor", profilePanelColor, status)}
                  />
                  <ColorChoiceGroup
                    label="About, Badges, and Daily Picture panels"
                    options={profileCardsColorOptions}
                    selected={displayCustomization.profileCardsColor}
                    eligibility={cosmeticEligibility}
                    developerPreview={developerCosmeticsPreview && developerCatalogVisible}
                    onSelect={(profileCardsColor, status) => chooseCosmetic("profileCardsColor", profileCardsColor, status)}
                  />
                  <ProfileMusicChoices
                    key={musicPromptActive ? "music-prompted" : "music-collapsed"}
                    selected={displayCustomization.musicMood}
                    initialExpanded={musicPromptActive}
                    onSelect={chooseProfileMusic}
                  />
                </div>
                {developerCosmeticsPreview && developerCatalogVisible ? (
                  <div className="customization-developer-preview" role="status">
                    <strong>Local developer catalog preview</strong>
                    <span>Available choices update this page only. Locked and unreleased choices are temporary visual previews; they do not unlock cosmetics or award rewards.</span>
                    {Object.keys(developerPreviewCustomization).length > 0 ? (
                      <button type="button" className="text-button" onClick={() => setDeveloperPreviewCustomization({})}>Clear temporary previews</button>
                    ) : null}
                  </div>
                ) : null}
                <p className="customization-demo-note">Earned cosmetics use the current demo profile’s eligibility. Changes reset when the page is refreshed.</p>
              </>
            ) : null}
          </section>
        ) : null}
      </section>

      {connectionList ? (
        <PeopleDialog
          title={connectionTitle}
          countLabel={connectionCountLabel}
          people={connectionPeople}
          viewerId={viewer.id}
          viewerNameColor={profileNameColorStyles[sharedNameColor]}
          emptyMessage={connectionEmptyMessage}
          note="Demo list. Counts are demo totals; some people are not shown."
          onClose={closeConnections}
        />
      ) : null}
    </div>
  );
}
