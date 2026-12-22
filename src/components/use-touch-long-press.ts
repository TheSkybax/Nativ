"use client";

import { useCallback, useEffect, useRef } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import {
  createTouchLongPressController,
  type TouchLongPressController
} from "@/lib/touch-long-press";

/**
 * Shared touch long-press behavior for buttons with a secondary action.
 * Hold a touch for 500 ms, release, and the secondary action opens after the
 * release click is ignored. A tap, drag, or scroll keeps the click action.
 */
export function useTouchLongPress({
  onLongPress,
  resetKey
}: {
  onLongPress: () => void;
  /** Changing this key clears pending timers and click guards. */
  resetKey: string;
}) {
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;
  const controllerRef = useRef<TouchLongPressController | null>(null);
  let controller = controllerRef.current;
  if (controller === null) {
    controller = createTouchLongPressController(() => {
      onLongPressRef.current();
    });
    controllerRef.current = controller;
  }

  useEffect(() => {
    controller.reset();
    return () => controller.reset();
  }, [controller, resetKey]);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      controller.pointerDown(event.pointerType, event.clientX, event.clientY);
    },
    [controller]
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      controller.pointerMove(event.clientX, event.clientY);
    },
    [controller]
  );

  const handlePointerUp = useCallback(() => {
    controller.pointerUp();
  }, [controller]);

  const cancel = useCallback(() => {
    controller.cancel();
  }, [controller]);

  const consumeSuppressedClick = useCallback(
    () => controller.consumeSuppressedClick(),
    [controller]
  );

  const handleContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (!controller.isTouchInteractionActive()) {
        return false;
      }
      event.preventDefault();
      return true;
    },
    [controller]
  );

  return {
    consumeSuppressedClick,
    handleContextMenu,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: cancel,
      onPointerLeave: cancel
    }
  };
}
