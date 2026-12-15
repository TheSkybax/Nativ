import { describe, expect, it, vi } from "vitest";
import { isEnterSubmit, submitOnEnter } from "./enter-submit";

describe("isEnterSubmit", () => {
  it("accepts plain Enter", () => {
    expect(isEnterSubmit({ key: "Enter", shiftKey: false })).toBe(true);
  });

  it("keeps Shift+Enter for a new line", () => {
    expect(isEnterSubmit({ key: "Enter", shiftKey: true })).toBe(false);
  });

  it("ignores modified Enter and other keys", () => {
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, ctrlKey: true })).toBe(false);
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, metaKey: true })).toBe(false);
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, altKey: true })).toBe(false);
    expect(isEnterSubmit({ key: "a", shiftKey: false })).toBe(false);
  });

  it("does not submit while an input method is composing", () => {
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, nativeEvent: { isComposing: true } })).toBe(false);
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, isComposing: true })).toBe(false);
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, keyCode: 229 })).toBe(false);
    expect(isEnterSubmit({ key: "Enter", shiftKey: false, nativeEvent: { keyCode: 229 } })).toBe(false);
  });
});

describe("submitOnEnter", () => {
  it("prevents the new line and runs the action on plain Enter", () => {
    const action = vi.fn();
    const preventDefault = vi.fn();
    expect(submitOnEnter({ key: "Enter", shiftKey: false, preventDefault }, action)).toBe(true);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(action).toHaveBeenCalledOnce();
  });

  it("leaves Shift+Enter and composition alone", () => {
    const action = vi.fn();
    const preventDefault = vi.fn();
    expect(submitOnEnter({ key: "Enter", shiftKey: true, preventDefault }, action)).toBe(false);
    expect(submitOnEnter({ key: "Enter", shiftKey: false, nativeEvent: { isComposing: true }, preventDefault }, action)).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(action).not.toHaveBeenCalled();
  });
});
