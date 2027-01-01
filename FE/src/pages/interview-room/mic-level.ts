// shortcut: fixed loudness range that suits ordinary headsets, calibrate per user if quiet microphones barely move the orb.
const QUIET_DB = -50;
const LOUD_DB = -10;

/**
 * Loudness of the open microphone from 0 to 1, measured when `current` is read, so it costs nothing while the orb
 * does not ask. It is decoration: whatever goes wrong here reads as silence and never reaches the recording.
 */
export function createMicLevel(streamRef: { readonly current: MediaStream | null }) {
  const samples = new Float32Array(512);
  let source: MediaStream | null = null;
  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;

  const release = () => {
    source = null;
    analyser = null;
    void context?.close();
    context = null;
  };

  const attach = (stream: MediaStream | null) => {
    release();
    source = stream;
    if (!stream) return;
    try {
      context = new AudioContext();
      const node = context.createAnalyser();
      node.fftSize = samples.length;
      context.createMediaStreamSource(stream).connect(node);
      analyser = node;
    } catch {
      // No Web Audio, or no audio track: the recording works without it.
    }
  };

  return {
    get current() {
      if (streamRef.current !== source) attach(streamRef.current);
      if (!analyser) return 0;
      // The camera may open before the first click, and browsers keep audio suspended until then.
      if (context?.state === 'suspended' && navigator.userActivation?.hasBeenActive !== false) void context.resume();
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const decibels = 10 * Math.log10(sum / samples.length);
      return Math.min(Math.max((decibels - QUIET_DB) / (LOUD_DB - QUIET_DB), 0), 1);
    },
    release,
  };
}
