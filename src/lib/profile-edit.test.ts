import { describe, expect, it } from "vitest";
import { createProfileEditState, profileEditReducer } from "./profile-edit";

const savedProfile = {
  displayName: "Calvin M.",
  bio: "Photographer, maker, and weekend walker.",
  avatarImage: null,
  visibleBadgeSlugs: ["founder", "one-year", "first-post", "first-conversation"]
};

const savedPicture = "data:image/webp;base64,UklGRg==";

describe("profile editing", () => {
  it("opens with the saved display name and About text", () => {
    const state = createProfileEditState(savedProfile);
    const editing = profileEditReducer(state, { type: "open" });

    expect(editing).toEqual({
      saved: savedProfile,
      draft: savedProfile,
      editing: true
    });
  });

  it("saves edited display name and About text", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const changedName = profileEditReducer(editing, {
      type: "change",
      field: "displayName",
      value: "Calvin"
    });
    const changedBio = profileEditReducer(changedName, {
      type: "change",
      field: "bio",
      value: "Photographer and maker."
    });

    expect(profileEditReducer(changedBio, { type: "save" })).toEqual({
      saved: { ...savedProfile, displayName: "Calvin", bio: "Photographer and maker." },
      draft: { ...savedProfile, displayName: "Calvin", bio: "Photographer and maker." },
      editing: false
    });
  });

  it("keeps a saved account settings name in step with the profile", () => {
    const state = createProfileEditState(savedProfile);
    const synced = profileEditReducer(state, {
      type: "sync-display-name",
      displayName: "Calvin Mercer"
    });

    expect(synced.saved.displayName).toBe("Calvin Mercer");
    expect(synced.draft.displayName).toBe("Calvin Mercer");
    expect(synced.editing).toBe(false);
  });

  it("discards draft changes when cancelled", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const changed = profileEditReducer(editing, {
      type: "change",
      field: "bio",
      value: "Unsaved About text."
    });

    expect(profileEditReducer(changed, { type: "cancel" })).toEqual({
      saved: savedProfile,
      draft: savedProfile,
      editing: false
    });
  });

  it("saves the selected badges", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const updatedSelection = profileEditReducer(editing, {
      type: "toggle-badge",
      slug: "one-year",
      visible: false
    });

    expect(profileEditReducer(updatedSelection, { type: "save" }).saved).toEqual({
      ...savedProfile,
      visibleBadgeSlugs: ["founder", "first-post", "first-conversation"]
    });
  });

  it("reveals newly earned badges without changing saved hidden ones", () => {
    const state = createProfileEditState({ ...savedProfile, visibleBadgeSlugs: ["founder"] });
    const revealed = profileEditReducer(state, {
      type: "reveal-badges",
      slugs: ["first-post", "founder"]
    });

    expect(revealed.saved.visibleBadgeSlugs).toEqual(["founder", "first-post"]);
    expect(revealed.draft.visibleBadgeSlugs).toEqual(["founder", "first-post"]);
    expect(profileEditReducer(revealed, { type: "reveal-badges", slugs: ["founder"] })).toBe(revealed);
  });

  it("reorders visible badges in the draft and saves the new order", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const reordered = profileEditReducer(editing, {
      type: "reorder-badge",
      slug: "first-conversation",
      targetIndex: 1
    });

    expect(reordered.draft.visibleBadgeSlugs).toEqual([
      "founder",
      "first-conversation",
      "one-year",
      "first-post"
    ]);
    expect(profileEditReducer(reordered, { type: "save" }).saved.visibleBadgeSlugs).toEqual(reordered.draft.visibleBadgeSlugs);
  });

  it("moves a badge to the hovered badge position when dragging forward", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const reordered = profileEditReducer(editing, {
      type: "reorder-badge",
      slug: "founder",
      targetIndex: 2
    });
    expect(reordered.draft.visibleBadgeSlugs).toEqual([
      "one-year",
      "first-post",
      "founder",
      "first-conversation"
    ]);
  });

  it("restores the original badge order after an invalid drag", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const reordered = profileEditReducer(editing, {
      type: "reorder-badge",
      slug: "first-conversation",
      targetIndex: 0
    });
    const restored = profileEditReducer(reordered, {
      type: "restore-badge-order",
      slugs: [...savedProfile.visibleBadgeSlugs]
    });

    expect(restored.draft.visibleBadgeSlugs).toEqual(savedProfile.visibleBadgeSlugs);
  });

  it("treats a badge reorder as a profile edit", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const reordered = profileEditReducer(editing, {
      type: "reorder-badge",
      slug: "first-conversation",
      targetIndex: 1
    });

    expect(profileEditReducer(reordered, { type: "save" }).saved).not.toBe(editing.saved);
  });

  it("ignores badge reorders when not editing or when either badge is hidden", () => {
    const initial = createProfileEditState(savedProfile);
    expect(profileEditReducer(initial, {
      type: "reorder-badge",
      slug: "one-year",
      targetIndex: 2
    })).toBe(initial);

    const editing = profileEditReducer(initial, { type: "open" });
    expect(profileEditReducer(editing, {
      type: "reorder-badge",
      slug: "missing",
      targetIndex: 1
    })).toBe(editing);
    expect(profileEditReducer(editing, {
      type: "reorder-badge",
      slug: "founder",
      targetIndex: savedProfile.visibleBadgeSlugs.length
    })).toBe(editing);
  });

  it("discards badge display changes when cancelled", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const hiddenBadge = profileEditReducer(editing, {
      type: "toggle-badge",
      slug: "first-conversation",
      visible: false
    });

    expect(profileEditReducer(hiddenBadge, { type: "cancel" }).saved).toEqual(savedProfile);
  });

  it("saves without changing saved values when there are no edits", () => {
    const state = createProfileEditState(savedProfile);
    const editing = profileEditReducer(state, { type: "open" });
    const saved = profileEditReducer(editing, { type: "save" });

    expect(saved.saved).toBe(state.saved);
    expect(saved).toEqual({
      saved: savedProfile,
      draft: savedProfile,
      editing: false
    });
  });

  it("saves an uploaded profile picture and can remove it later", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const withPicture = profileEditReducer(editing, {
      type: "set-avatar-image",
      image: savedPicture
    });

    expect(withPicture.draft.avatarImage).toBe(savedPicture);
    const saved = profileEditReducer(withPicture, { type: "save" });
    expect(saved.saved.avatarImage).toBe(savedPicture);
    expect(saved.editing).toBe(false);

    const reopened = profileEditReducer(saved, { type: "open" });
    expect(reopened.draft.avatarImage).toBe(savedPicture);
    const removed = profileEditReducer(reopened, {
      type: "set-avatar-image",
      image: null
    });
    expect(profileEditReducer(removed, { type: "save" }).saved.avatarImage).toBeNull();
  });

  it("discards an unsaved profile picture when cancelled", () => {
    const editing = profileEditReducer(createProfileEditState(savedProfile), { type: "open" });
    const changed = profileEditReducer(editing, {
      type: "set-avatar-image",
      image: savedPicture
    });

    expect(profileEditReducer(changed, { type: "cancel" })).toEqual({
      saved: savedProfile,
      draft: savedProfile,
      editing: false
    });
  });

  it("ignores picture changes while not editing", () => {
    const state = createProfileEditState(savedProfile);

    expect(profileEditReducer(state, {
      type: "set-avatar-image",
      image: savedPicture
    })).toBe(state);
  });

  it("keeps a stored browser picture in step with the saved profile", () => {
    const state = createProfileEditState(savedProfile);
    const synced = profileEditReducer(state, {
      type: "sync-avatar-image",
      image: savedPicture
    });

    expect(synced.saved.avatarImage).toBe(savedPicture);
    expect(synced.draft.avatarImage).toBe(savedPicture);
    expect(synced.editing).toBe(false);
  });
});
