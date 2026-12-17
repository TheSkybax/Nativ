import { describe, expect, it, vi } from "vitest";
import {
  createProfileMusicGainGraph,
  resumeProfileMusicContext,
  supportsNativeMediaVolume
} from "./profile-music-volume";

describe("profile music volume", () => {
  it("uses native media volume when the browser honors it", () => {
    const audio = { volume: 0.6 };

    expect(supportsNativeMediaVolume(audio)).toBe(true);
    expect(audio.volume).toBeCloseTo(0.6);
  });

  it("detects an iPhone-style volume property that ignores writes", () => {
    const audio = {
      get volume() {
        return 1;
      },
      set volume(_value: number) {
        // iPhones ignore writes and keep reporting full volume.
      }
    };

    expect(supportsNativeMediaVolume(audio)).toBe(false);
    expect(audio.volume).toBe(1);
  });

  it("does not treat a throwing volume setter as support", () => {
    const audio = {};
    Object.defineProperty(audio, "volume", {
      get: () => 1,
      set: () => {
        throw new Error("blocked");
      }
    });

    expect(supportsNativeMediaVolume(audio as { volume: number })).toBe(false);
  });

  it("routes the audio through a clamped gain node and resumes it", () => {
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    const gain = {
      gain: { value: 1 },
      connect: vi.fn(),
      disconnect: vi.fn()
    };
    const destination = { name: "destination" };
    let state: AudioContextState = "suspended";
    const resume = vi.fn(() => {
      state = "running";
      return Promise.resolve();
    });
    const audio = {} as HTMLAudioElement;

    class FakeAudioContext {
      get state() {
        return state;
      }
      destination = destination;
      createMediaElementSource = vi.fn(() => source);
      createGain = vi.fn(() => gain);
      resume = resume;
      close = vi.fn(() => Promise.resolve());
    }

    const graph = createProfileMusicGainGraph(
      audio,
      1.4,
      FakeAudioContext as unknown as new () => AudioContext
    );

    expect(graph).not.toBeNull();
    expect(graph?.gain.gain.value).toBe(1);
    expect(graph?.source.connect).toHaveBeenCalledWith(gain);
    expect(graph?.gain.connect).toHaveBeenCalledWith(destination);
    expect(graph?.context.createMediaElementSource).toHaveBeenCalledWith(audio);

    if (!graph) {
      return;
    }

    resumeProfileMusicContext(graph.context);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(graph.context.state).toBe("running");
    resumeProfileMusicContext(graph.context);
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it("returns null and closes the context when the audio source fails", () => {
    const close = vi.fn(() => Promise.resolve());

    class FailingAudioContext {
      destination = {};
      createMediaElementSource = vi.fn(() => {
        throw new Error("already connected");
      });
      createGain = vi.fn();
      resume = vi.fn(() => Promise.resolve());
      close = close;
    }

    const graph = createProfileMusicGainGraph(
      {} as HTMLAudioElement,
      0.5,
      FailingAudioContext as unknown as new () => AudioContext
    );

    expect(graph).toBeNull();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
