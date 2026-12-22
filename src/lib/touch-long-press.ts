// Shared timing for a touch long press that opens a secondary action.
// A touch must press and hold this long; a normal tap keeps the click action.
export const TOUCH_LONG_PRESS_MS = 500;
// Let the browser finish the click that follows a touch release before the
// dialog appears under the finger.
export const TOUCH_OPEN_DELAY_MS = 50;
// Moving the finger farther than this turns the press into a scroll or drag.
export const TOUCH_MOVE_TOLERANCE_PX = 10;

type TimerHandle = ReturnType<typeof setTimeout>;

export type TouchLongPressController = {
  /** Start a press. Only touch pointers can become a long press. */
  pointerDown: (pointerType: string, x: number, y: number) => void;
  pointerMove: (x: number, y: number) => void;
  pointerUp: () => void;
  /** Cancel an active press, such as on pointer leave or cancel. */
  cancel: () => void;
  /** True while a touch press, long-press hold, or release guard is active. */
  isTouchInteractionActive: () => boolean;
  /** True once for the click that follows a successful long-press release. */
  consumeSuppressedClick: () => boolean;
  /** Clear all timers and flags, such as when the target or user changes. */
  reset: () => void;
};

/**
 * Owns the touch long-press rules so buttons with a secondary hold action
 * behave the same way: 500 ms hold, cancel after a 10 px drag, then open the
 * secondary action 50 ms after release while swallowing the release click.
 */
export function createTouchLongPressController(
  onLongPress: () => void
): TouchLongPressController {
  let longPressTimer: TimerHandle | null = null;
  let openTimer: TimerHandle | null = null;
  let longPressReady = false;
  let touchStart: { x: number; y: number } | null = null;
  let suppressClick = false;

  function clearLongPressTimer() {
    if (longPressTimer !== null) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  function clearOpenTimer() {
    if (openTimer !== null) {
      clearTimeout(openTimer);
      openTimer = null;
    }
  }

  function cancel() {
    clearLongPressTimer();
    longPressReady = false;
    touchStart = null;
  }

  function reset() {
    cancel();
    clearOpenTimer();
    suppressClick = false;
  }

  return {
    pointerDown(pointerType, x, y) {
      // A new press must never inherit an old long-press guard. If the release
      // click never arrived, this clears the guard for the next tap.
      suppressClick = false;
      if (pointerType !== "touch") {
        return;
      }

      cancel();
      touchStart = { x, y };
      longPressTimer = setTimeout(() => {
        longPressTimer = null;
        longPressReady = true;
      }, TOUCH_LONG_PRESS_MS);
    },
    pointerMove(x, y) {
      if (!touchStart) {
        return;
      }

      if (Math.hypot(x - touchStart.x, y - touchStart.y) > TOUCH_MOVE_TOLERANCE_PX) {
        cancel();
      }
    },
    pointerUp() {
      if (!touchStart) {
        return;
      }

      const shouldOpen = longPressReady;
      cancel();
      if (!shouldOpen) {
        return;
      }

      // The release still produces a click on the button. Let that click land
      // before the dialog covers the release point.
      suppressClick = true;
      openTimer = setTimeout(() => {
        openTimer = null;
        // If no click arrives, do not swallow a later keyboard activation.
        suppressClick = false;
        onLongPress();
      }, TOUCH_OPEN_DELAY_MS);
    },
    cancel,
    isTouchInteractionActive() {
      return Boolean(touchStart || longPressReady || suppressClick);
    },
    consumeSuppressedClick() {
      if (!suppressClick) {
        return false;
      }
      suppressClick = false;
      return true;
    },
    reset
  };
}
