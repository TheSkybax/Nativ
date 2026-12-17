"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent
} from "react";
import { createPortal, flushSync } from "react-dom";
import {
  DailyPictureCameraIcon,
  DailyPictureClipIcon
} from "@/components/daily-picture-icon";
import {
  captureStreamFrame,
  createCanvasFile,
  stopMediaStream
} from "@/lib/capture-media";
import {
  KEYBOARD_CLIP_STEP_PX,
  createCenteredClipRect,
  createClipRect,
  getCropPixels,
  getMediaCaptureError,
  isScreenShareDismissed,
  isUsableClipRect,
  moveClipRect,
  resizeClipRect,
  type CapturePoint,
  type CaptureRect,
  type CaptureSize
} from "@/lib/picture-capture";

type CaptureMode = "choose" | "camera" | "clip";

function waitForPaint() {
  return new Promise<void>((resolve) => {
    let settled = false;
    let frame = 0;

    function finish() {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
      resolve();
    }

    const timer = window.setTimeout(finish, 240);
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(finish);
    });
  });
}

/**
 * Computer capture options for the Daily Picture: take a photo with the
 * computer's camera, or capture a screen and drag a box over the part to keep.
 * The dialog also owns its modal behavior: portal, focus trap, Escape, scroll
 * lock and the inert app shell.
 */
export function DailyPictureCaptureDialog({
  onClose,
  onPhotoPicked
}: {
  onClose: () => void;
  onPhotoPicked: (file: File) => void;
}) {
  const [mode, setMode] = useState<CaptureMode>("choose");
  const [screenBusy, setScreenBusy] = useState(false);
  const [screenError, setScreenError] = useState("");
  const [screenNotice, setScreenNotice] = useState("");
  const [hideForCapture, setHideForCapture] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [clipSize, setClipSize] = useState<CaptureSize | null>(null);
  const [selection, setSelection] = useState<CaptureRect | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [clipError, setClipError] = useState("");

  const titleId = useId();
  const descriptionId = useId();
  const clipHelpId = useId();

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const cameraOptionRef = useRef<HTMLButtonElement | null>(null);
  const takePhotoButtonRef = useRef<HTMLButtonElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const clipOverlayRef = useRef<HTMLDivElement | null>(null);
  const clipCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clipUrlRef = useRef<string | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenBusyRef = useRef(false);
  const operationRef = useRef(0);
  const mountedRef = useRef(true);
  const dragStartRef = useRef<CapturePoint | null>(null);
  const dragPointerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const onPhotoPickedRef = useRef(onPhotoPicked);

  useEffect(() => {
    onCloseRef.current = onClose;
    onPhotoPickedRef.current = onPhotoPicked;
  }, [onClose, onPhotoPicked]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      operationRef.current += 1;
      stopMediaStream(cameraStreamRef.current);
      cameraStreamRef.current = null;
      stopMediaStream(screenStreamRef.current);
      screenStreamRef.current = null;
      if (clipUrlRef.current) {
        URL.revokeObjectURL(clipUrlRef.current);
        clipUrlRef.current = null;
      }
    };
  }, []);

  const releaseDialog = useCallback(() => {
    operationRef.current += 1;
    stopMediaStream(cameraStreamRef.current);
    cameraStreamRef.current = null;
    stopMediaStream(screenStreamRef.current);
    screenStreamRef.current = null;
    document.querySelector<HTMLElement>(".app-shell")?.removeAttribute("inert");
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const wasInert = shell?.hasAttribute("inert") ?? false;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (shell && !wasInert) {
      shell.setAttribute("inert", "");
    }
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        releaseDialog();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), a[href], [tabindex='0']"
        )
      ].filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (shell && !wasInert) {
        shell.removeAttribute("inert");
      }
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [releaseDialog]);

  useEffect(() => {
    if (hideForCapture) {
      return;
    }

    if (mode === "clip") {
      clipOverlayRef.current?.focus();
    } else if (mode === "camera") {
      if (cameraReady && !cameraError) {
        takePhotoButtonRef.current?.focus();
      } else {
        closeButtonRef.current?.focus();
      }
    } else {
      cameraOptionRef.current?.focus();
    }
  }, [cameraError, cameraReady, hideForCapture, mode]);

  useEffect(() => {
    if (mode !== "camera" || !cameraStream) {
      return;
    }

    const video = videoRef.current;
    if (!video) {
      return;
    }

    let cancelled = false;
    video.srcObject = cameraStream;

    function markReady() {
      if (!cancelled) {
        setCameraReady(true);
      }
    }

    function markError() {
      if (cancelled) {
        return;
      }
      stopMediaStream(cameraStream);
      cameraStreamRef.current = null;
      setCameraStream(null);
      setCameraReady(false);
      setCameraError("The camera preview stopped. Try again.");
    }

    video.addEventListener("loadeddata", markReady);
    video.addEventListener("canplay", markReady);
    video.addEventListener("error", markError);
    if (video.readyState >= 2 && video.videoWidth > 0) {
      markReady();
    }
    video.play().catch((error: unknown) => {
      if (cancelled) {
        return;
      }
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        markError();
      }
    });

    return () => {
      cancelled = true;
      video.removeEventListener("loadeddata", markReady);
      video.removeEventListener("canplay", markReady);
      video.removeEventListener("error", markError);
      video.srcObject = null;
      stopMediaStream(cameraStream);
    };
  }, [cameraStream, mode]);

  async function startCamera() {
    if (screenBusyRef.current) {
      return;
    }

    const op = operationRef.current + 1;
    operationRef.current = op;
    stopMediaStream(cameraStreamRef.current);
    cameraStreamRef.current = null;
    setCameraStream(null);
    setMode("camera");
    setCameraError("");
    setCameraReady(false);
    setActionBusy(false);

    const mediaDevices = navigator.mediaDevices as MediaDevices | undefined;
    if (!mediaDevices?.getUserMedia) {
      if (mountedRef.current && operationRef.current === op) {
        setCameraError("This browser cannot open a camera. Go back and choose Capture a screenshot instead.");
      }
      return;
    }

    try {
      const stream = await mediaDevices.getUserMedia({
        video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      if (!mountedRef.current || operationRef.current !== op) {
        stopMediaStream(stream);
        return;
      }
      cameraStreamRef.current = stream;
      setCameraStream(stream);
    } catch (error) {
      if (!mountedRef.current || operationRef.current !== op) {
        return;
      }
      setCameraError(getMediaCaptureError(error, "camera"));
    }
  }

  function backToChoose() {
    operationRef.current += 1;
    screenBusyRef.current = false;
    stopMediaStream(cameraStreamRef.current);
    cameraStreamRef.current = null;
    setCameraStream(null);
    stopMediaStream(screenStreamRef.current);
    screenStreamRef.current = null;
    if (clipUrlRef.current) {
      URL.revokeObjectURL(clipUrlRef.current);
      clipUrlRef.current = null;
    }
    clipCanvasRef.current = null;
    dragStartRef.current = null;
    dragPointerRef.current = null;
    setIsDragging(false);
    setClipUrl(null);
    setClipSize(null);
    setSelection(null);
    setClipError("");
    setCameraReady(false);
    setCameraError("");
    setScreenError("");
    setScreenNotice("");
    setScreenBusy(false);
    setHideForCapture(false);
    setActionBusy(false);
    setMode("choose");
  }

  async function captureCameraPhoto() {
    const video = videoRef.current;
    if (!video || !cameraReady || actionBusy) {
      return;
    }
    if (!video.videoWidth || !video.videoHeight) {
      setCameraError("The camera picture is not ready. Try again.");
      return;
    }

    const op = operationRef.current;
    setActionBusy(true);
    setCameraError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("The camera picture could not be made.");
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const file = await createCanvasFile(canvas, "daily-picture-camera", false);
      if (!mountedRef.current || operationRef.current !== op) {
        return;
      }
      onPhotoPickedRef.current(file);
    } catch {
      if (mountedRef.current && operationRef.current === op) {
        setCameraError("The photo could not be taken. Try again.");
      }
    } finally {
      if (mountedRef.current) {
        setActionBusy(false);
      }
    }
  }

  async function startScreenshot() {
    if (screenBusyRef.current) {
      return;
    }

    setScreenError("");
    setScreenNotice("");
    setClipError("");
    const mediaDevices = navigator.mediaDevices as MediaDevices | undefined;
    if (!mediaDevices?.getDisplayMedia) {
      setScreenError("This browser cannot capture a screenshot. Choose Open camera instead.");
      return;
    }

    const op = operationRef.current + 1;
    operationRef.current = op;
    screenBusyRef.current = true;
    setScreenBusy(true);
    let stream: MediaStream | null = null;

    try {
      stream = await mediaDevices.getDisplayMedia({ video: true, audio: false });
      if (!mountedRef.current || operationRef.current !== op) {
        stopMediaStream(stream);
        return;
      }
      screenStreamRef.current = stream;

      // Hide the dialog before the frame is read, so the dialog is not part
      // of the clip when the whole screen is shared.
      flushSync(() => {
        setHideForCapture(true);
        setScreenBusy(false);
      });
      await waitForPaint();
      if (!mountedRef.current || operationRef.current !== op) {
        return;
      }

      const frame = await captureStreamFrame(stream);
      if (!mountedRef.current || operationRef.current !== op) {
        URL.revokeObjectURL(frame.url);
        return;
      }

      screenStreamRef.current = null;
      if (clipUrlRef.current) {
        URL.revokeObjectURL(clipUrlRef.current);
      }
      clipUrlRef.current = frame.url;
      clipCanvasRef.current = frame.canvas;
      setClipUrl(frame.url);
      setClipSize(frame.size);
      setSelection(null);
      setClipError("");
      setHideForCapture(false);
      setMode("clip");
    } catch (error) {
      if (mountedRef.current && operationRef.current === op) {
        const message = getMediaCaptureError(error, "screen");
        setHideForCapture(false);
        if (isScreenShareDismissed(error)) {
          setScreenError("");
          setScreenNotice(message);
        } else {
          setScreenNotice("");
          setScreenError(message);
        }
      }
    } finally {
      stopMediaStream(stream);
      screenStreamRef.current = null;
      screenBusyRef.current = false;
      if (mountedRef.current && operationRef.current === op) {
        setScreenBusy(false);
      }
    }
  }

  function getClipPoint(clientX: number, clientY: number): CapturePoint | null {
    const overlay = clipOverlayRef.current;
    if (!overlay || !clipSize) {
      return null;
    }

    const bounds = overlay.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      return null;
    }

    return {
      x: Math.min(
        Math.max(((clientX - bounds.left) / bounds.width) * clipSize.width, 0),
        clipSize.width
      ),
      y: Math.min(
        Math.max(((clientY - bounds.top) / bounds.height) * clipSize.height, 0),
        clipSize.height
      )
    };
  }

  function handleClipPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const point = getClipPoint(event.clientX, event.clientY);
    if (!point || !clipSize) {
      return;
    }

    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragPointerRef.current = event.pointerId;
    dragStartRef.current = point;
    setIsDragging(true);
    setClipError("");
    setSelection(createClipRect(point, point, clipSize));
  }

  function handleClipPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointerRef.current !== event.pointerId) {
      return;
    }

    const start = dragStartRef.current;
    if (!start || !clipSize) {
      return;
    }

    const point = getClipPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }

    event.preventDefault();
    setSelection(createClipRect(start, point, clipSize));
  }

  function finishClipDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointerRef.current !== event.pointerId) {
      return;
    }

    dragPointerRef.current = null;
    dragStartRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setSelection((current) => (isUsableClipRect(current) ? current : null));
  }

  function handleClipLostPointerCapture(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointerRef.current !== event.pointerId) {
      return;
    }

    dragPointerRef.current = null;
    dragStartRef.current = null;
    setIsDragging(false);
  }

  function handleClipKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const size = clipSize;
    if (!size) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (isUsableClipRect(selection)) {
        void useClipSelection();
      } else {
        setClipError("");
        setSelection(createCenteredClipRect(size));
      }
      return;
    }

    if (event.key === " ") {
      event.preventDefault();
      if (!isUsableClipRect(selection)) {
        setClipError("");
        setSelection(createCenteredClipRect(size));
      }
      return;
    }

    const dx =
      event.key === "ArrowRight"
        ? KEYBOARD_CLIP_STEP_PX
        : event.key === "ArrowLeft"
          ? -KEYBOARD_CLIP_STEP_PX
          : 0;
    const dy =
      event.key === "ArrowDown"
        ? KEYBOARD_CLIP_STEP_PX
        : event.key === "ArrowUp"
          ? -KEYBOARD_CLIP_STEP_PX
          : 0;
    if ((!dx && !dy) || !selection) {
      return;
    }

    event.preventDefault();
    setSelection(
      event.shiftKey
        ? resizeClipRect(selection, dx, dy, size)
        : moveClipRect(selection, dx, dy, size)
    );
  }

  async function useClipSelection() {
    const source = clipCanvasRef.current;
    const size = clipSize;
    if (!source || !size || !selection || !isUsableClipRect(selection) || actionBusy) {
      return;
    }

    const crop = getCropPixels(selection, size);
    if (!isUsableClipRect(crop, 1)) {
      setClipError("Drag a bigger box over the part you want.");
      return;
    }

    const op = operationRef.current;
    setActionBusy(true);
    setClipError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = crop.width;
      canvas.height = crop.height;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("The clip could not be made.");
      }
      context.drawImage(
        source,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        crop.width,
        crop.height
      );
      const file = await createCanvasFile(canvas, "daily-picture-clip", true);
      if (!mountedRef.current || operationRef.current !== op) {
        return;
      }
      onPhotoPickedRef.current(file);
    } catch {
      if (mountedRef.current && operationRef.current === op) {
        setClipError("The clip could not be made. Drag the box again.");
      }
    } finally {
      if (mountedRef.current) {
        setActionBusy(false);
      }
    }
  }

  if (hideForCapture) {
    return null;
  }

  const usableSelection = isUsableClipRect(selection);
  const selectionStyle: CSSProperties | undefined =
    selection && clipSize && selection.width > 0 && selection.height > 0
      ? {
          left: `${(selection.x / clipSize.width) * 100}%`,
          top: `${(selection.y / clipSize.height) * 100}%`,
          width: `${(selection.width / clipSize.width) * 100}%`,
          height: `${(selection.height / clipSize.height) * 100}%`
        }
      : undefined;
  const panelClass =
    mode === "clip"
      ? "daily-picture-clip-panel"
      : mode === "camera"
        ? "daily-picture-dialog-panel daily-picture-camera-panel"
        : "daily-picture-dialog-panel";

  return createPortal(
    <div
      className={`daily-picture-dialog${mode === "clip" ? " daily-picture-dialog-clip" : ""}`}
      onClick={mode === "choose" ? releaseDialog : undefined}
    >
      <div
        ref={panelRef}
        className={panelClass}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={mode === "clip" ? clipHelpId : descriptionId}
        onClick={(event) => event.stopPropagation()}
      >
        {mode === "choose" ? (
          <>
            <div className="daily-picture-dialog-head">
              <div>
                <p className="eyebrow">Daily Picture</p>
                <h2 id={titleId}>Take today&apos;s picture</h2>
              </div>
              <button
                ref={closeButtonRef}
                className="daily-picture-dialog-close"
                type="button"
                aria-label="Close capture options"
                onClick={releaseDialog}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="daily-picture-dialog-body">
              <p className="daily-picture-dialog-copy" id={descriptionId}>
                Choose how to take your picture.
              </p>

              {screenError ? (
                <p className="daily-picture-dialog-error" role="alert">
                  {screenError}
                </p>
              ) : null}

              {screenNotice ? (
                <p className="daily-picture-dialog-status" role="status">
                  {screenNotice}
                </p>
              ) : null}

              <div className="daily-picture-capture-options">
                <button
                  ref={cameraOptionRef}
                  className="daily-picture-capture-option"
                  type="button"
                  aria-disabled={screenBusy || undefined}
                  onClick={() => {
                    void startCamera();
                  }}
                >
                  <span className="daily-picture-capture-option-icon" aria-hidden="true">
                    <DailyPictureCameraIcon size={24} />
                  </span>
                  <span className="daily-picture-capture-option-copy">
                    <strong>Open camera</strong>
                    <small>Take a photo with this computer&apos;s camera.</small>
                  </span>
                </button>

                <button
                  className="daily-picture-capture-option"
                  type="button"
                  aria-disabled={screenBusy || undefined}
                  onClick={() => {
                    void startScreenshot();
                  }}
                >
                  <span className="daily-picture-capture-option-icon" aria-hidden="true">
                    <DailyPictureClipIcon size={24} />
                  </span>
                  <span className="daily-picture-capture-option-copy">
                    <strong>Capture a screenshot</strong>
                    <small>Pick a screen or window, then drag a box over the part you want.</small>
                  </span>
                </button>
              </div>

              {screenBusy ? (
                <p className="daily-picture-dialog-status" role="status">
                  Waiting for you to choose a screen or window...
                </p>
              ) : null}

              <p className="daily-picture-dialog-note">
                Your browser asks what to share. To clip another app, pick its window. Sharing
                stops as soon as the clip is taken.
              </p>
            </div>

            <div className="daily-picture-dialog-actions">
              <button
                className="daily-picture-dialog-secondary"
                type="button"
                onClick={releaseDialog}
              >
                Cancel
              </button>
            </div>
          </>
        ) : mode === "camera" ? (
          <>
            <div className="daily-picture-dialog-head">
              <div>
                <p className="eyebrow">Daily Picture</p>
                <h2 id={titleId}>Open camera</h2>
              </div>
              <button
                ref={closeButtonRef}
                className="daily-picture-dialog-close"
                type="button"
                aria-label="Close camera"
                onClick={releaseDialog}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="daily-picture-dialog-body">
              <div className="daily-picture-camera-stage">
                {!cameraError ? (
                  <video
                    ref={videoRef}
                    className="daily-picture-camera-video"
                    autoPlay
                    playsInline
                    muted
                    aria-label="Camera preview"
                  />
                ) : null}
                {!cameraReady && !cameraError ? (
                  <p className="daily-picture-camera-status" role="status">
                    Starting camera...
                  </p>
                ) : null}
                {cameraError ? (
                  <p className="daily-picture-camera-error" role="alert">
                    {cameraError}
                  </p>
                ) : null}
              </div>
              <p
                className="daily-picture-dialog-copy daily-picture-camera-copy"
                id={descriptionId}
              >
                If your browser asks, allow camera access. When the preview shows what you
                want, take the photo.
              </p>
            </div>

            <div className="daily-picture-dialog-actions">
              <button
                className="daily-picture-dialog-secondary"
                type="button"
                onClick={backToChoose}
                disabled={actionBusy}
              >
                Back
              </button>
              {cameraError ? (
                <button
                  className="primary-action daily-picture-dialog-primary"
                  type="button"
                  onClick={() => {
                    void startCamera();
                  }}
                  disabled={actionBusy}
                >
                  Try again
                </button>
              ) : (
                <button
                  ref={takePhotoButtonRef}
                  className="primary-action daily-picture-dialog-primary"
                  type="button"
                  onClick={() => {
                    void captureCameraPhoto();
                  }}
                  disabled={!cameraReady || actionBusy}
                >
                  {actionBusy ? "Taking photo..." : "Take photo"}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="daily-picture-clip-head">
              <div>
                <p className="eyebrow">Daily Picture</p>
                <h2 id={titleId}>Capture a screenshot</h2>
                <p className="daily-picture-dialog-copy">
                  Drag a box over the part you want to use.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                className="daily-picture-dialog-close"
                type="button"
                aria-label="Close screenshot capture"
                onClick={releaseDialog}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="daily-picture-clip-stage">
              <div className="daily-picture-clip-frame">
                {clipUrl ? (
                  <img
                    className="daily-picture-clip-image"
                    src={clipUrl}
                    alt="Screenshot to crop"
                    draggable={false}
                  />
                ) : null}
                <div
                  ref={clipOverlayRef}
                  className={`daily-picture-clip-overlay${isDragging ? " is-dragging" : ""}`}
                  tabIndex={0}
                  role="group"
                  aria-label="Screenshot crop area"
                  aria-describedby={clipHelpId}
                  onPointerDown={handleClipPointerDown}
                  onPointerMove={handleClipPointerMove}
                  onPointerUp={finishClipDrag}
                  onPointerCancel={finishClipDrag}
                  onLostPointerCapture={handleClipLostPointerCapture}
                  onKeyDown={handleClipKeyDown}
                >
                  {selectionStyle ? (
                    <span
                      className="daily-picture-clip-selection"
                      style={selectionStyle}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              </div>
            </div>

            <p id={clipHelpId} className="sr-only">
              Drag over the image to select the part you want. Press Enter to place a box in
              the center. Use the arrow keys to move the box. Hold Shift and use the arrow
              keys to change its size. Press Enter again to use the clip.
            </p>

            <div className="daily-picture-clip-actions">
              <div className="daily-picture-clip-info">
                <p className="daily-picture-clip-instruction">
                  {usableSelection && selection
                    ? `Selection: ${Math.round(selection.width)} × ${Math.round(selection.height)} pixels.`
                    : "Drag over the image to choose an area."}
                </p>
                {clipError ? (
                  <p className="daily-picture-dialog-error" role="alert">
                    {clipError}
                  </p>
                ) : null}
              </div>
              <div className="daily-picture-clip-buttons">
                <button
                  className="daily-picture-dialog-secondary"
                  type="button"
                  onClick={backToChoose}
                  disabled={actionBusy}
                >
                  Back
                </button>
                <button
                  className="primary-action daily-picture-dialog-primary"
                  type="button"
                  onClick={() => {
                    void useClipSelection();
                  }}
                  disabled={!usableSelection || actionBusy}
                >
                  {actionBusy ? "Making clip..." : "Use this clip"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
