// One recogniser per worker; the page terminates the worker after each run so memory is never shared between runs.
// A classic worker, because the sherpa-onnx runtime needs importScripts.

const PAD = 0.2 * 16000;
const CHUNK = 1600; // 100 ms

// --- What the runtimes really do: wasm memory and threads, seen from outside. ---
const memories = new Set();
let workersSpawned = 0;
let threadsStarted = 0;

const NativeMemory = WebAssembly.Memory;
WebAssembly.Memory = class extends NativeMemory {
  constructor(descriptor) {
    super(descriptor);
    memories.add(this);
  }
};
for (const name of ['instantiate', 'instantiateStreaming']) {
  const native = WebAssembly[name];
  WebAssembly[name] = async (...args) => {
    const result = await native.apply(WebAssembly, args);
    for (const value of Object.values((result.instance ?? result).exports)) if (value instanceof NativeMemory) memories.add(value);
    return result;
  };
}
const NativeWorker = self.Worker;
self.Worker = class extends NativeWorker {
  constructor(...args) {
    super(...args);
    workersSpawned++;
  }
  postMessage(message, ...rest) {
    if (message && Object.values(message).includes('run')) threadsStarted++; // Emscripten's "start a pthread" command
    super.postMessage(message, ...rest);
  }
};

const bytesOf = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} for ${url}. Run "node fetch.mjs" first.`);
  return new Uint8Array(await response.arrayBuffer());
};

// --- Engines: streaming ones have push() and finish(), the others decode(). ---
const engines = {
  async moonshine() {
    const { Transcriber } = await import('/vendor/moonshine/transcriber.js');
    const { ModelArch } = await import('/vendor/moonshine/enums.js');
    const names = ['adapter.ort', 'cross_kv.ort', 'decoder_kv.ort', 'encoder.ort', 'frontend.model.ort',
      'frontend.weights.ort', 'streaming_config.json', 'tokenizer.bin'];
    const files = {};
    for (const name of names) files[name] = await bytesOf(`/models/moonshine-tiny-streaming-vi/${name}`);
    const transcriber = await Transcriber.load({ files, modelArch: ModelArch.TinyStreaming });
    const stream = transcriber.createStream();
    stream.start();
    const text = (transcript) => transcript.lines.map((line) => line.text).join(' ').trim();
    return {
      push(chunk) {
        stream.addAudio(chunk, 16000);
        return text(stream.transcribe());
      },
      finish() {
        stream.stop();
        const final = text(stream.transcribe());
        stream.start();
        return final;
      },
    };
  },

  async sherpa(threads) {
    if (threads > 1) throw new Error('The official sherpa-onnx WASM build has no pthread support, so only the single-threaded variant exists.');
    const model = '/models/zipformer-vi-int8-2025-04-20';
    const files = {
      'encoder.onnx': await bytesOf(`${model}/encoder-epoch-12-avg-8.int8.onnx`),
      'decoder.onnx': await bytesOf(`${model}/decoder-epoch-12-avg-8.onnx`),
      'joiner.onnx': await bytesOf(`${model}/joiner-epoch-12-avg-8.int8.onnx`),
      'vi-tokens.txt': await bytesOf(`${model}/tokens.txt`),
    };
    importScripts('/vendor/sherpa/sherpa-onnx-asr.js');
    await new Promise((resolve, reject) => {
      self.Module = {
        locateFile: (file) => `/vendor/sherpa/${file}`,
        // The bundle ships with English Whisper files; an empty package skips them and ours are written instead.
        getPreloadedPackage: () => new ArrayBuffer(0),
        onRuntimeInitialized: resolve,
        onAbort: (reason) => reject(new Error(`sherpa-onnx aborted: ${reason}`)),
      };
      importScripts('/vendor/sherpa/sherpa-onnx-wasm-main-vad-asr.js');
    });
    for (const [name, bytes] of Object.entries(files)) Module.FS_createDataFile('/', name, bytes, true, true, true);
    const recognizer = new OfflineRecognizer({
      modelConfig: {
        transducer: { encoder: './encoder.onnx', decoder: './decoder.onnx', joiner: './joiner.onnx' },
        tokens: './vi-tokens.txt', modelType: 'transducer', numThreads: threads,
      },
    }, Module);
    return {
      decode(pcm) {
        const stream = recognizer.createStream();
        stream.acceptWaveform(16000, pcm);
        recognizer.decode(stream);
        const { text } = recognizer.getResult(stream);
        stream.free();
        return text.trim();
      },
    };
  },

  async phowhisper(threads) {
    const { env, pipeline } = await import('/vendor/transformers/transformers.min.js');
    Object.assign(env, { allowRemoteModels: false, allowLocalModels: true, localModelPath: '/models/',
      useBrowserCache: false, useWasmCache: false });
    env.backends.onnx.wasm.wasmPaths = '/vendor/ort/';
    env.backends.onnx.wasm.numThreads = threads;
    const recognize = await pipeline('automatic-speech-recognition', 'onnx-community/PhoWhisper-base-ONNX', { device: 'wasm', dtype: 'q8' });
    return {
      async decode(pcm, lang) {
        const { text } = await recognize(pcm, { language: lang === 'en' ? 'en' : 'vi', task: 'transcribe' });
        return text.trim();
      },
    };
  },
};

let engine;

const stats = () => {
  const downloads = new Map(performance.getEntriesByType('resource').map((r) => [r.name, r.decodedBodySize]));
  const total = (part) => [...downloads].filter(([url]) => url.includes(part)).reduce((sum, [, size]) => sum + size, 0);
  return {
    downloadBytes: { model: total('/models/'), runtime: total('/vendor/') },
    wasmMemoryBytes: [...memories].reduce((sum, memory) => sum + memory.buffer.byteLength, 0),
    threads: { workersSpawned, threadsStarted },
  };
};

const ops = {
  async load({ candidate, threads }) {
    // Moonshine sizes its thread pool from hardwareConcurrency and has no option for it.
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: threads });
    engine = await engines[candidate](threads);
    return { streaming: !!engine.push };
  },

  /** Runs one clip on the arrival clock of THRESHOLDS.md, section 2. Times in ms, positions in samples. */
  async clip({ pcm, segments, lang }) {
    let clock = 0;
    let processingMs = 0;
    const timed = async (arrival, work) => {
      const started = performance.now();
      const result = await work();
      const cost = performance.now() - started;
      processingMs += cost;
      clock = Math.max(clock, arrival / 16) + cost;
      return result;
    };
    const last = segments.at(-1);
    if (!last) return { transcript: '', processingMs: 0, endToFinalMs: null };

    const texts = [];
    if (engine.push) {
      for (let at = 0; at < last.closedAt; at += CHUNK) {
        const until = Math.min(at + CHUNK, last.closedAt);
        const chunk = new Float32Array(until - at);
        chunk.set(pcm.subarray(at, until));
        await timed(until, () => engine.push(chunk));
      }
      texts.push(await timed(last.closedAt, () => engine.finish()));
    } else {
      for (const { start, end, closedAt } of segments) {
        const speech = pcm.slice(Math.max(0, start - PAD), end + PAD);
        texts.push(await timed(closedAt, () => engine.decode(speech, lang)));
      }
    }
    return { transcript: texts.filter(Boolean).join(' '), processingMs, endToFinalMs: clock - last.end / 16 };
  },

  push: ({ pcm }) => engine.push(pcm),
  finish: () => engine.finish(),
  decode: ({ pcm, lang }) => engine.decode(pcm, lang),
  stats,
};

// Some runtimes fail outside the promise they return and would otherwise hang until the timeout.
self.addEventListener('unhandledrejection', ({ reason }) => postMessage({ fatal: String(reason) }));

self.onmessage = async ({ data: { id, op, args } }) => {
  try {
    postMessage({ id, result: await ops[op](args) });
  } catch (error) {
    postMessage({ id, error: error?.message ? `${error.name ?? 'Error'}: ${error.message}` : String(error) });
  }
};
