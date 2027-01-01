// Silero VAD v5 and the one definition of "end of speech" (THRESHOLDS.md, section 2).
export const SAMPLE_RATE = 16000;
export const FRAME = 512;
const CONTEXT = 64; // samples of the previous frame the v5 model expects in front of each frame
const SPEECH_STARTS = 0.5;
const SPEECH_ENDS = 0.35;
const HANGOVER = 0.5 * SAMPLE_RATE;
const MIN_SPEECH = 0.25 * SAMPLE_RATE;
const MAX_SEGMENT = 20 * SAMPLE_RATE;

/** Feeds on one speech probability per frame; push() returns a segment when it closes. Units are samples. */
export class Segmenter {
  #position = 0;
  #start = null;
  #silence = null;

  push(probability) {
    const frameStart = this.#position;
    const now = (this.#position += FRAME);
    if (probability >= SPEECH_STARTS) {
      this.#start ??= frameStart;
      this.#silence = null;
    } else if (this.#start !== null && probability < SPEECH_ENDS) {
      this.#silence ??= frameStart;
    }
    if (this.#start === null) return null;

    const pausedLongEnough = this.#silence !== null && now - this.#silence >= HANGOVER;
    if (!pausedLongEnough && now - this.#start < MAX_SEGMENT) return null;
    const segment = { start: this.#start, end: this.#silence ?? now, closedAt: now };
    this.#start = pausedLongEnough ? null : now;
    this.#silence = null;
    return segment.end - segment.start >= MIN_SPEECH ? segment : null;
  }
}

/** Streaming wrapper around the ONNX model. `ort` is the onnxruntime-web module. */
export class SileroVad {
  #ort; #session; #state; #context = new Float32Array(CONTEXT);

  static async load(ort, url) {
    const vad = new SileroVad();
    vad.#ort = ort;
    vad.#session = await ort.InferenceSession.create(url, { executionProviders: ['wasm'] });
    vad.reset();
    return vad;
  }

  reset() {
    this.#state = new this.#ort.Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
    this.#context = new Float32Array(CONTEXT);
  }

  async probability(frame) {
    const input = new Float32Array(CONTEXT + FRAME);
    input.set(this.#context);
    input.set(frame, CONTEXT);
    this.#context = input.slice(-CONTEXT);
    const result = await this.#session.run({
      input: new this.#ort.Tensor('float32', input, [1, input.length]),
      state: this.#state,
      sr: new this.#ort.Tensor('int64', BigInt64Array.of(BigInt(SAMPLE_RATE)), []),
    });
    this.#state = result.stateN;
    return result.output.data[0];
  }

  /** Segments of a whole clip. A second of silence is appended so the last one can close. */
  async segments(pcm) {
    this.reset();
    const segmenter = new Segmenter();
    const found = [];
    for (let at = 0; at < pcm.length + SAMPLE_RATE; at += FRAME) {
      const frame = new Float32Array(FRAME);
      frame.set(pcm.subarray(at, at + FRAME));
      const segment = segmenter.push(await this.probability(frame));
      if (segment) found.push(segment);
    }
    return found;
  }
}
