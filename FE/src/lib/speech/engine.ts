/** The functions of tinyasr_web.wasm in use; the whole C API is in include/tinyasr.h of TinyASR. */
interface Engine {
  memory: WebAssembly.Memory;
  web_alloc(size: number): number;
  web_free(pointer: number, size: number): void;
  tinyasr_load(model: number, modelSize: number, vad: number, vadSize: number, error: number, errorSize: number): number;
  tinyasr_file_new(models: number, language: number, beam: number, error: number, errorSize: number): number;
  tinyasr_file_push(file: number, samples: number, count: number): void;
  tinyasr_file_finish(file: number): void;
  tinyasr_file_next(file: number): number;
  tinyasr_file_free(file: number): void;
}

export interface SpokenWord {
  text: string;
  /** Seconds from the start of the audio. */
  start: number;
  end: number;
}

export interface Recogniser {
  /** Mono samples at 16 kHz. */
  recognise(samples: Float32Array): SpokenWord[];
}

const ERROR_SIZE = 512;
const CHUNK_SAMPLES = 80_000;
// On 60 Vietnamese FLEURS clips: 5.6% wrong words against 6.2% with a beam of 1, for a tenth more time.
const BEAM = 4;

export function createRecogniser(instance: WebAssembly.Instance, model: Uint8Array, vad: Uint8Array, language: string): Recogniser {
  const engine = instance.exports as unknown as Engine;

  // The memory moves when it grows, so every access makes its own view.
  const bytes = () => new Uint8Array(engine.memory.buffer);

  const withBytes = <T>(data: Uint8Array, use: (pointer: number, size: number) => T): T => {
    const pointer = engine.web_alloc(data.length);
    if (!pointer) throw new Error('Out of memory');
    bytes().set(data, pointer);
    try {
      return use(pointer, data.length);
    } finally {
      engine.web_free(pointer, data.length);
    }
  };

  const readText = (pointer: number) => {
    const memory = bytes();
    return new TextDecoder().decode(memory.slice(pointer, memory.indexOf(0, pointer)));
  };

  const open = (call: (error: number) => number) => withBytes(new Uint8Array(ERROR_SIZE), (error) => {
    const handle = call(error);
    if (!handle) throw new Error(readText(error));
    return handle;
  });

  const models = withBytes(model, (modelAt, modelSize) => withBytes(vad, (vadAt, vadSize) => (
    open((error) => engine.tinyasr_load(modelAt, modelSize, vadAt, vadSize, error, ERROR_SIZE))
  )));

  return {
    recognise(samples) {
      const file = withBytes(new TextEncoder().encode(`${language}\0`), (code) => (
        open((error) => engine.tinyasr_file_new(models, code, BEAM, error, ERROR_SIZE))
      ));
      const words: SpokenWord[] = [];
      const takeWords = () => {
        for (let next = engine.tinyasr_file_next(file); next; next = engine.tinyasr_file_next(file)) {
          words.push(...JSON.parse(readText(next)));
        }
      };
      try {
        for (let at = 0; at < samples.length; at += CHUNK_SAMPLES) {
          const chunk = samples.subarray(at, at + CHUNK_SAMPLES);
          withBytes(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength), (pointer) => (
            engine.tinyasr_file_push(file, pointer, chunk.length)
          ));
          takeWords();
        }
        engine.tinyasr_file_finish(file);
        takeWords();
        return words;
      } finally {
        engine.tinyasr_file_free(file);
      }
    },
  };
}
