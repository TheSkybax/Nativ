export type EditableProfileDetails = {
  displayName: string;
  bio: string;
  avatarImage: string | null;
  visibleBadgeSlugs: string[];
};

export type ProfileEditState = {
  saved: EditableProfileDetails;
  draft: EditableProfileDetails;
  editing: boolean;
};

export type ProfileEditAction =
  | { type: "open" }
  | { type: "change"; field: "displayName" | "bio"; value: string }
  | { type: "set-avatar-image"; image: string | null }
  | { type: "sync-display-name"; displayName: string }
  | { type: "sync-avatar-image"; image: string | null }
  | { type: "toggle-badge"; slug: string; visible: boolean }
  | { type: "reveal-badges"; slugs: string[] }
  | { type: "reorder-badge"; slug: string; targetIndex: number }
  | { type: "restore-badge-order"; slugs: string[] }
  | { type: "save" }
  | { type: "cancel" };

export function createProfileEditState(details: EditableProfileDetails): ProfileEditState {
  const saved = { ...details, visibleBadgeSlugs: [...details.visibleBadgeSlugs] };

  return {
    saved,
    draft: { ...saved, visibleBadgeSlugs: [...saved.visibleBadgeSlugs] },
    editing: false
  };
}

export function profileEditReducer(state: ProfileEditState, action: ProfileEditAction): ProfileEditState {
  switch (action.type) {
    case "open":
      return {
        ...state,
        draft: { ...state.saved, visibleBadgeSlugs: [...state.saved.visibleBadgeSlugs] },
        editing: true
      };
    case "change":
      if (!state.editing) {
        return state;
      }

      return {
        ...state,
        draft: { ...state.draft, [action.field]: action.value }
      };
    case "set-avatar-image":
      if (!state.editing || state.draft.avatarImage === action.image) {
        return state;
      }

      return {
        ...state,
        draft: { ...state.draft, avatarImage: action.image }
      };
    case "sync-display-name": {
      if (state.saved.displayName === action.displayName) {
        return state;
      }

      return {
        ...state,
        saved: { ...state.saved, displayName: action.displayName },
        draft: state.editing
          ? state.draft
          : { ...state.draft, displayName: action.displayName }
      };
    }
    case "sync-avatar-image": {
      if (state.saved.avatarImage === action.image) {
        return state;
      }

      return {
        ...state,
        saved: { ...state.saved, avatarImage: action.image },
        draft: state.editing
          ? state.draft
          : { ...state.draft, avatarImage: action.image }
      };
    }
    case "toggle-badge":
      if (!state.editing || state.draft.visibleBadgeSlugs.includes(action.slug) === action.visible) {
        return state;
      }

      return {
        ...state,
        draft: {
          ...state.draft,
          visibleBadgeSlugs: action.visible
            ? [...state.draft.visibleBadgeSlugs, action.slug]
            : state.draft.visibleBadgeSlugs.filter((slug) => slug !== action.slug)
        }
      };
    case "reveal-badges": {
      // Newly earned badges show on the profile once. A badge the owner hides
      // later stays hidden until they add it again.
      const addMissing = (slugs: string[]) => {
        const additions = action.slugs.filter((slug) => !slugs.includes(slug));
        return additions.length > 0 ? [...slugs, ...additions] : slugs;
      };
      const savedVisible = addMissing(state.saved.visibleBadgeSlugs);
      const draftVisible = addMissing(state.draft.visibleBadgeSlugs);
      if (savedVisible === state.saved.visibleBadgeSlugs && draftVisible === state.draft.visibleBadgeSlugs) {
        return state;
      }

      return {
        ...state,
        saved:
          savedVisible === state.saved.visibleBadgeSlugs
            ? state.saved
            : { ...state.saved, visibleBadgeSlugs: savedVisible },
        draft:
          draftVisible === state.draft.visibleBadgeSlugs
            ? state.draft
            : { ...state.draft, visibleBadgeSlugs: draftVisible }
      };
    }
    case "reorder-badge": {
      if (!state.editing) {
        return state;
      }

      const fromIndex = state.draft.visibleBadgeSlugs.indexOf(action.slug);
      if (fromIndex < 0 || action.targetIndex < 0 || action.targetIndex >= state.draft.visibleBadgeSlugs.length) {
        return state;
      }

      const visibleBadgeSlugs = [...state.draft.visibleBadgeSlugs];
      visibleBadgeSlugs.splice(fromIndex, 1);
      const targetIndex = Math.min(action.targetIndex, visibleBadgeSlugs.length);
      visibleBadgeSlugs.splice(targetIndex, 0, action.slug);
      if (visibleBadgeSlugs.every((slug, index) => slug === state.draft.visibleBadgeSlugs[index])) {
        return state;
      }
      return {
        ...state,
        draft: { ...state.draft, visibleBadgeSlugs }
      };
    }
    case "restore-badge-order": {
      if (!state.editing) {
        return state;
      }

      const current = state.draft.visibleBadgeSlugs;
      const restored = action.slugs;
      if (
        restored.length !== current.length ||
        new Set(restored).size !== current.length ||
        restored.some((slug) => !current.includes(slug)) ||
        restored.every((slug, index) => slug === current[index])
      ) {
        return state;
      }

      return {
        ...state,
        draft: { ...state.draft, visibleBadgeSlugs: [...restored] }
      };
    }
    case "save": {
      if (!state.editing) {
        return state;
      }

      const unchanged =
        state.draft.displayName === state.saved.displayName &&
        state.draft.bio === state.saved.bio &&
        state.draft.avatarImage === state.saved.avatarImage &&
        state.draft.visibleBadgeSlugs.length === state.saved.visibleBadgeSlugs.length &&
        state.draft.visibleBadgeSlugs.every((slug, index) => slug === state.saved.visibleBadgeSlugs[index]);
      const saved = unchanged ? state.saved : state.draft;

      return {
        saved,
        draft: saved,
        editing: false
      };
    }
    case "cancel":
      return {
        saved: state.saved,
        draft: { ...state.saved, visibleBadgeSlugs: [...state.saved.visibleBadgeSlugs] },
        editing: false
      };
  }
}
