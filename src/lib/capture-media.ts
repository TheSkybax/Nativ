import { maxPostImageBytes } from "@/lib/post-images";
import type { CaptureSize } from "@/lib/picture-capture";

export function stopMediaStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("The picture could not be created."));
        }
      },
      type,
      quality
    );
  });
}

export async function createCanvasFile(
  canvas: HTMLCanvasElement,
  baseName: string,
  asPng: boolean
) {
  let type = asPng ? "image/png" : "image/jpeg";
  let extension = asPng ? "png" : "jpg";
  let blob = await canvasToBlob(canvas, type, asPng ? undefined : 0.92);

  // A big screen clip can pass the upload limit as a PNG. A JPEG keeps it.
  if (asPng && blob.size > maxPostImageBytes) {
    type = "image/jpeg";
    extension = "jpg";
    blob = await canvasToBlob(canvas, type, 0.92);
  }

  return new File([blob], `${baseName}.${extension}`, {
    type,
    lastModified: Date.now()
  });
}

function waitForVideoFrame(video: HTMLVideoElement, track: MediaStreamTrack | null) {
  return new Promise<void>((resolve, reject) => {
    let settled = false;

    function cleanup() {
      video.removeEventListener("loadeddata", handleReady);
      video.removeEventListener("canplay", handleReady);
      video.removeEventListener("error", handleError);
      track?.removeEventListener("ended", handleEnded);
      window.clearTimeout(timeout);
    }

    function finish() {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve();
    }

    function fail() {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      reject(new Error("The screen frame could not be read."));
    }

    function handleReady() {
      finish();
    }

    function handleError() {
      fail();
    }

    function handleEnded() {
      fail();
    }

    const timeout = window.setTimeout(fail, 3000);
    video.addEventListener("loadeddata", handleReady);
    video.addEventListener("canplay", handleReady);
    video.addEventListener("error", handleError);
    track?.addEventListener("ended", handleEnded);
    if (track?.readyState === "ended") {
      fail();
      return;
    }

    video
      .play()
      .then(() => {
        if (video.readyState >= 2) {
          finish();
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        fail();
      });
  });
}

export async function captureStreamFrame(stream: MediaStream) {
  const videoTrack = stream.getVideoTracks()[0] ?? null;
  if (!videoTrack || videoTrack.readyState === "ended") {
    stopMediaStream(stream);
    throw new Error("The screen share ended before the clip was taken.");
  }

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  video.style.cssText =
    "position:fixed;left:-10000px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
  document.body.appendChild(video);

  try {
    video.srcObject = stream;
    await waitForVideoFrame(video, videoTrack);

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      throw new Error("The screen frame is empty.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("The screen frame could not be read.");
    }
    context.drawImage(video, 0, 0, width, height);

    const blob = await canvasToBlob(canvas, "image/png");
    return {
      canvas,
      size: { width, height } as CaptureSize,
      url: URL.createObjectURL(blob)
    };
  } finally {
    video.srcObject = null;
    video.remove();
    stopMediaStream(stream);
  }
}
