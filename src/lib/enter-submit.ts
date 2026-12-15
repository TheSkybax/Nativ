export type EnterSubmitKeyEvent = {
  key: string;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  keyCode?: number;
  isComposing?: boolean;
  nativeEvent?: { isComposing?: boolean; keyCode?: number };
  preventDefault?: () => void;
};

/** Plain Enter submits; Shift+Enter and modified keys keep their default behavior. */
export function isEnterSubmit(event: EnterSubmitKeyEvent): boolean {
  if (event.key !== "Enter") return false;
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false;
  if (
    event.isComposing ||
    event.keyCode === 229 ||
    event.nativeEvent?.isComposing ||
    event.nativeEvent?.keyCode === 229
  ) {
    return false;
  }
  return true;
}

/** Prevent a new line and run the submit action for a plain Enter key. */
export function submitOnEnter(event: EnterSubmitKeyEvent, action: () => void): boolean {
  if (!isEnterSubmit(event)) return false;
  event.preventDefault?.();
  action();
  return true;
}
