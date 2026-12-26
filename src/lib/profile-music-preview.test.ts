import { describe, expect, it } from "vitest";
import {
  createProfileMusicPreviewController,
  type ProfileMusicPreviewAudio,
  type ProfileMusicPreviewState
} from "./profile-music-preview";

const STREAM_BASE = "https://api.audius.co/v1/tracks";

class FakeAudio implements ProfileMusicPreviewAudio {
  paused = true;
  error: { readonly code: number; readonly message: string } | null = null;
  playCalls = 0;
  loadCount = 0;
  private source = "";
  private pending: Array<{ resolve: () => void; reject: (error: Error) => void }> = [];

  get src() {
    return this.source;
  }

  set src(value: string) {
    this.source = value;
  }

  getAttribute(name: string) {
    return name === "src" && this.source ? this.source : null;
  }

  removeAttribute(name: string) {
    if (name === "src") {
      this.source = "";
    }
  }

  load() {
    this.loadCount += 1;
    this.error = null;
  }

  pause() {
    this.paused = true;
  }

  play() {
    this.playCalls += 1;
    this.paused = false;
    return new Promise<void>((resolve, reject) => {
      this.pending.push({ resolve, reject });
    });
  }

  resolvePlay() {
    this.pending.shift()?.resolve();
  }

  rejectPlay(error = new Error("Playback was blocked.")) {
    this.paused = true;
    this.pending.shift()?.reject(error);
  }
}

function createHarness(getStreamUrl = (trackId: string) => `${STREAM_BASE}/${trackId}/stream`) {
  const audio = new FakeAudio();
  const states: Array<ProfileMusicPreviewState | null> = [];
  const controller = createProfileMusicPreviewController({
    audio,
    getStreamUrl,
    onState: (state) => states.push(state)
  });
  return { audio, states, controller };
}

async function startPlaying(
  harness: ReturnType<typeof createHarness>,
  trackId = "trackA"
) {
  const pending = harness.controller.toggle(trackId);
  harness.audio.resolvePlay();
  await pending;
}

describe("createProfileMusicPreviewController", () => {
  it("loads the stream and reports playing after the play request resolves", async () => {
    const { audio, states, controller } = createHarness();

    const pending = controller.toggle("trackA");

    expect(audio.src).toBe(`${STREAM_BASE}/trackA/stream`);
    expect(audio.paused).toBe(false);
    expect(audio.getAttribute("src")).toBe(`${STREAM_BASE}/trackA/stream`);
    expect(states).toEqual([{ trackId: "trackA", status: "loading" }]);

    audio.resolvePlay();
    await pending;

    expect(states).toEqual([
      { trackId: "trackA", status: "loading" },
      { trackId: "trackA", status: "playing" }
    ]);
  });

  it("pauses and resumes the same track without loading it again", async () => {
    const harness = createHarness();
    const { audio, states, controller } = harness;
    await startPlaying(harness);

    await controller.toggle("trackA");
    expect(audio.paused).toBe(true);
    expect(audio.src).toBe(`${STREAM_BASE}/trackA/stream`);
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "paused" });

    const loadsBeforeResume = audio.loadCount;
    const resume = controller.toggle("trackA");
    expect(audio.loadCount).toBe(loadsBeforeResume);
    expect(audio.src).toBe(`${STREAM_BASE}/trackA/stream`);
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "loading" });

    audio.resolvePlay();
    await resume;
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "playing" });
  });

  it("switches tracks and ignores a late result from the previous play request", async () => {
    const { audio, states, controller } = createHarness();

    const first = controller.toggle("trackA");
    const second = controller.toggle("trackB");

    expect(audio.src).toBe(`${STREAM_BASE}/trackB/stream`);
    expect(states.at(-1)).toEqual({ trackId: "trackB", status: "loading" });

    audio.resolvePlay();
    await first;
    expect(states.at(-1)).toEqual({ trackId: "trackB", status: "loading" });

    audio.resolvePlay();
    await second;
    expect(states.at(-1)).toEqual({ trackId: "trackB", status: "playing" });
  });

  it("returns to paused when the browser blocks playback", async () => {
    const { audio, states, controller } = createHarness();

    const pending = controller.toggle("trackA");
    audio.rejectPlay(new Error("NotAllowedError"));
    await pending;

    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "paused" });

    const retry = controller.toggle("trackA");
    expect(audio.src).toBe(`${STREAM_BASE}/trackA/stream`);
    audio.resolvePlay();
    await retry;
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "playing" });
  });

  it("stops playback, clears the source, and reports no preview", async () => {
    const harness = createHarness();
    const { audio, states, controller } = harness;
    await startPlaying(harness);

    controller.stop();

    expect(audio.paused).toBe(true);
    expect(audio.src).toBe("");
    expect(audio.getAttribute("src")).toBeNull();
    expect(states.at(-1)).toBeNull();

    controller.stop();
    expect(states.filter((state) => state === null)).toHaveLength(1);
  });

  it("ignores a play result that resolves after stop", async () => {
    const { audio, states, controller } = createHarness();

    const pending = controller.toggle("trackA");
    controller.stop();
    audio.resolvePlay();
    await pending;

    expect(states.at(-1)).toBeNull();
  });

  it("returns to paused when a preview ends", async () => {
    const harness = createHarness();
    const { audio, states, controller } = harness;
    await startPlaying(harness);

    audio.pause();
    controller.handleEnded();

    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "paused" });
  });

  it("ignores error events after release and reports a failed stream", async () => {
    const { audio, states, controller } = createHarness();

    controller.handleError();
    expect(states).toEqual([]);

    const pending = controller.toggle("trackA");
    audio.error = { code: 2, message: "Network error." };
    controller.handleError();
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "error" });

    audio.rejectPlay();
    await pending;
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "error" });

    controller.stop();
    controller.handleError();
    expect(states.at(-1)).toBeNull();
  });

  it("reloads a failed preview when toggled again", async () => {
    const { audio, states, controller } = createHarness();

    const first = controller.toggle("trackA");
    audio.error = { code: 2, message: "Network error." };
    controller.handleError();
    audio.rejectPlay();
    await first;

    const loadsBeforeRetry = audio.loadCount;
    const retry = controller.toggle("trackA");
    expect(audio.loadCount).toBe(loadsBeforeRetry + 1);
    expect(audio.error).toBeNull();
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "loading" });

    audio.resolvePlay();
    await retry;
    expect(states.at(-1)).toEqual({ trackId: "trackA", status: "playing" });
  });

  it("stops sound without reporting state after destroy", async () => {
    const harness = createHarness();
    const { audio, states, controller } = harness;
    await startPlaying(harness);
    const stateCount = states.length;

    controller.destroy();

    expect(audio.paused).toBe(true);
    expect(audio.src).toBe("");
    expect(states).toHaveLength(stateCount);

    await controller.toggle("trackB");
    expect(audio.src).toBe("");
    expect(states).toHaveLength(stateCount);
  });

  it("does nothing when a track has no valid stream", async () => {
    const { audio, states, controller } = createHarness(() => "");

    await controller.toggle("bad id");

    expect(audio.playCalls).toBe(0);
    expect(audio.src).toBe("");
    expect(states).toEqual([]);
  });
});
