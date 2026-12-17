export type ProfileMusicGainGraph = {
  context: AudioContext;
  source: MediaElementAudioSourceNode;
  gain: GainNode;
};

type AudioContextConstructor = new () => AudioContext;

function clampVolume(value: number) {
  return Math.min(1, Math.max(0, value));
}

/**
 * iPhones ignore HTMLMediaElement.volume and always report 1. Probe the
 * property once so the player can use a Web Audio gain stage there instead.
 */
export function supportsNativeMediaVolume(audio: Pick<HTMLAudioElement, "volume">) {
  try {
    const original = audio.volume;
    const probe = original === 0.5 ? 0.4 : 0.5;
    audio.volume = probe;
    const supported = Math.abs(audio.volume - probe) < 0.01;
    audio.volume = original;
    return supported;
  } catch {
    return false;
  }
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }

  const audioWindow = window as typeof window & {
    webkitAudioContext?: AudioContextConstructor;
  };
  return window.AudioContext ?? audioWindow.webkitAudioContext ?? null;
}

/** Routes the audio element through a gain node so phones can lower it. */
export function createProfileMusicGainGraph(
  audio: HTMLAudioElement,
  volume: number,
  AudioContextConstructor: AudioContextConstructor | null = getAudioContextConstructor()
): ProfileMusicGainGraph | null {
  if (!AudioContextConstructor) {
    return null;
  }

  let context: AudioContext | null = null;
  try {
    context = new AudioContextConstructor();
    const source = context.createMediaElementSource(audio);
    const gain = context.createGain();
    gain.gain.value = clampVolume(volume);
    source.connect(gain);
    gain.connect(context.destination);
    return { context, source, gain };
  } catch {
    if (context) {
      void context.close().catch(() => {});
    }
    return null;
  }
}

export function resumeProfileMusicContext(context: AudioContext) {
  if (context.state !== "running") {
    void context.resume().catch(() => {});
  }
}
