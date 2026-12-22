import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TOUCH_LONG_PRESS_MS,
  TOUCH_OPEN_DELAY_MS,
  createTouchLongPressController
} from "./touch-long-press";

describe("touch long press", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens after a 500 ms hold and release, and swallows the release click", () => {
    const onLongPress = vi.fn();
    const controller = createTouchLongPressController(onLongPress);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS - 1);
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS * 2);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(controller.consumeSuppressedClick()).toBe(false);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.pointerUp();
    expect(controller.consumeSuppressedClick()).toBe(true);
    expect(onLongPress).not.toHaveBeenCalled();

    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it("does not treat a short tap, drag, or mouse press as a long press", () => {
    const onLongPress = vi.fn();
    const controller = createTouchLongPressController(onLongPress);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(200);
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(controller.consumeSuppressedClick()).toBe(false);

    controller.pointerDown("touch", 10, 10);
    controller.pointerMove(25, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(controller.consumeSuppressedClick()).toBe(false);

    controller.pointerDown("mouse", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it("keeps a small finger movement inside the long press", () => {
    const onLongPress = vi.fn();
    const controller = createTouchLongPressController(onLongPress);

    controller.pointerDown("touch", 10, 10);
    controller.pointerMove(15, 15);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it("clears the click guard when the open timer fires", () => {
    const onLongPress = vi.fn();
    const controller = createTouchLongPressController(onLongPress);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(controller.consumeSuppressedClick()).toBe(false);
  });

  it("reports an active touch interaction for context menu suppression", () => {
    const controller = createTouchLongPressController(vi.fn());
    expect(controller.isTouchInteractionActive()).toBe(false);

    controller.pointerDown("touch", 10, 10);
    expect(controller.isTouchInteractionActive()).toBe(true);
    controller.pointerUp();
    expect(controller.isTouchInteractionActive()).toBe(false);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    expect(controller.isTouchInteractionActive()).toBe(true);
    controller.pointerUp();
    expect(controller.isTouchInteractionActive()).toBe(true);

    expect(controller.consumeSuppressedClick()).toBe(true);
    expect(controller.isTouchInteractionActive()).toBe(false);
    controller.reset();
  });

  it("reset clears pending timers and the click guard", () => {
    const onLongPress = vi.fn();
    const controller = createTouchLongPressController(onLongPress);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.pointerUp();
    controller.reset();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(controller.consumeSuppressedClick()).toBe(false);

    controller.pointerDown("touch", 10, 10);
    vi.advanceTimersByTime(TOUCH_LONG_PRESS_MS);
    controller.reset();
    controller.pointerUp();
    vi.advanceTimersByTime(TOUCH_OPEN_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it("uses the same hold and open delay as the like button", () => {
    expect(TOUCH_LONG_PRESS_MS).toBe(500);
    expect(TOUCH_OPEN_DELAY_MS).toBe(50);
  });
});
