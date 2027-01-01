import * as ort from './vendor/ort/ort.wasm.min.mjs';
import { scoreRun } from './lib/wer.mjs';
import { FRAME, SAMPLE_RATE, Segmenter, SileroVad } from './lib/vad.mjs';

const $ = (id) => document.getElementById(id);
const CANDIDATES = {
  moonshine: { label: 'Moonshine streaming', model: 'moonshine-ai tiny-streaming-vi (int8, 2026-08-24)' },
  sherpa: { label: 'sherpa-onnx', model: 'sherpa-onnx-zipformer-vi-int8-2025-04-20' },
  phowhisper: { label: 'transformers.js', model: 'onnx-community/PhoWhisper-base-ONNX (q8)' },
};
const VARIANTS = ['multi', 'single'];
const CALL_TIMEOUT_MS = 300_000;
// ?threads=N overrides. 4 is where onnxruntime-web itself stops adding threads by default.
const MULTI_THREADS = Number(new URLSearchParams(location.search).get('threads')) || Math.min(4, navigator.hardwareConcurrency);

const results = {
  schema: 1,
  kind: 'browser',
  note: '',
  startedAt: new Date().toISOString(),
  machine: {
    label: '',
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory ?? null,
    crossOriginIsolated: self.crossOriginIsolated,
    sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
  },
  clipSet: '',
  tabWasHidden: document.hidden,
  runs: [],
  mic: [],
};
document.addEventListener('visibilitychange', () => { results.tabWasHidden ||= document.hidden; });

const status = (text, isError = false) => {
  $('status').textContent = text;
  $('status').classList.toggle('error', isError);
};

/** A worker with promise-based calls. */
function openWorker() {
  const worker = new Worker('worker.js');
  const pending = new Map();
  let nextId = 0;
  const failAll = (message) => {
    for (const { reject } of pending.values()) reject(new Error(message));
    pending.clear();
  };
  worker.onmessage = ({ data: { id, result, error, fatal } }) => {
    if (fatal) return void failAll(fatal);
    const call = pending.get(id);
    pending.delete(id);
    if (error) call?.reject(new Error(error));
    else call?.resolve(result);
  };
  worker.onerror = (event) => failAll(event.message || 'The worker crashed.');
  return {
    close: () => worker.terminate(),
    call: (op, args) => new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${op} did not finish within ${CALL_TIMEOUT_MS / 1000} s`));
      }, CALL_TIMEOUT_MS);
      const settle = (done) => (value) => { clearTimeout(timer); done(value); };
      pending.set(id, { resolve: settle(resolve), reject: settle(reject) });
      worker.postMessage({ id, op, args });
    }),
  };
}

let vadPromise;
function getVad() {
  ort.env.wasm.wasmPaths = new URL('./vendor/ort/', location.href).href;
  ort.env.wasm.numThreads = 1;
  return (vadPromise ??= SileroVad.load(ort, 'models/silero_vad_v5.onnx'));
}

async function loadClips(manifestPath) {
  const response = await fetch(manifestPath);
  if (!response.ok) throw new Error(`Cannot read ${manifestPath} (${response.status}). See clips/README.md.`);
  const manifest = await response.json();
  const vad = await getVad();
  const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE); // decodeAudioData resamples to this rate
  const clips = [];
  for (const clip of manifest.clips) {
    status(`Reading ${clip.file}`);
    const file = await fetch(new URL(encodeURIComponent(clip.file), response.url));
    if (!file.ok) throw new Error(`Missing clip ${clip.file} (${file.status})`);
    const audio = await decoder.decodeAudioData(await file.arrayBuffer());
    const pcm = audio.getChannelData(0);
    const started = performance.now();
    const segments = await vad.segments(pcm);
    clips.push({ ...clip, pcm, segments, vadMs: performance.now() - started });
  }
  return { manifest, clips };
}

/** Null when not isolated, and when a runtime parks its threads in Atomics.wait: the browser then never answers. */
async function browserMemory() {
  if (!performance.measureUserAgentSpecificMemory) return null;
  const timeout = new Promise((resolve) => { setTimeout(resolve, 15_000, null); });
  return Promise.race([performance.measureUserAgentSpecificMemory().then((m) => m.bytes, () => null), timeout]);
}

async function runCandidate(candidate, variant, clips) {
  const requested = variant === 'single' ? 1 : MULTI_THREADS;
  const run = { candidate, model: CANDIDATES[candidate].model, variant, ok: false, error: null,
    threads: { requested }, clips: [] };
  results.runs.push(run);
  const worker = openWorker();
  try {
    status(`${CANDIDATES[candidate].label}, ${variant}: loading`);
    const loadStarted = performance.now();
    const { streaming } = await worker.call('load', { candidate, threads: requested });
    run.loadMs = performance.now() - loadStarted;
    run.streaming = streaming;

    status(`${CANDIDATES[candidate].label}, ${variant}: warming up`);
    const warmupStarted = performance.now();
    await worker.call('clip', { pcm: new Float32Array(SAMPLE_RATE), segments: [{ start: 0, end: 8000, closedAt: SAMPLE_RATE }], lang: 'vi' });
    await worker.call('clip', clips[0]);
    run.warmupMs = performance.now() - warmupStarted;

    for (const [index, clip] of clips.entries()) {
      status(`${CANDIDATES[candidate].label}, ${variant}: clip ${index + 1} of ${clips.length}`);
      const { id, lang, reference, pcm, segments, vadMs } = clip;
      const entry = { id, lang, reference, durationMs: pcm.length / 16, vadMs, vadSegments: segments.length,
        speechEndMs: segments.length ? segments.at(-1).end / 16 : null,
        transcript: null, processingMs: null, rtf: null, endToFinalMs: null, error: null };
      run.clips.push(entry);
      try {
        Object.assign(entry, await worker.call('clip', { pcm, segments, lang }));
        entry.rtf = entry.processingMs / entry.durationMs;
      } catch (error) {
        entry.error = error.message;
      }
      scoreRun(run);
      render();
    }
    const { threads, downloadBytes, wasmMemoryBytes } = await worker.call('stats');
    status(`${CANDIDATES[candidate].label}, ${variant}: measuring memory`);
    Object.assign(run, {
      ok: run.clips.every((clip) => !clip.error),
      threads: { requested, used: 1 + threads.threadsStarted, ...threads },
      downloadBytes,
      // Wasm memory never shrinks, so its final size is its peak. The browser-wide figure needs isolation.
      peakMemory: { wasmBytes: wasmMemoryBytes, browserBytesAtEnd: await browserMemory() },
    });
  } catch (error) {
    run.error = error.message;
  } finally {
    worker.close();
    render();
  }
}

// --- Rendering ---
const number = (value, digits = 0) => (value == null ? '–' : value.toFixed(digits));
const percent = (value) => (value == null ? '–' : `${(value * 100).toFixed(1)}%`);
const megabytes = (value) => (value == null ? '–' : (value / 1e6).toFixed(0));

function fill(table, head, rows) {
  const row = (cells, tag) => {
    const tr = document.createElement('tr');
    for (const cell of cells) {
      const element = document.createElement(tag);
      element.textContent = cell;
      if (tag === 'td' && /^[–\d]/.test(cell)) element.className = 'n';
      tr.append(element);
    }
    return tr;
  };
  table.replaceChildren(row(head, 'th'), ...rows.map((cells) => row(cells, 'td')));
}

function render() {
  const name = (run) => `${CANDIDATES[run.candidate].label} (${run.variant})`;
  fill($('summary'), ['Candidate', 'Threads used', 'Model MB', 'Runtime MB', 'Load ms', 'Wasm MB', 'Browser MB', 'Language', 'WER', 'CER',
    'RTF', 'End to final, median ms', 'max ms', 'Error'],
  results.runs.flatMap((run) => (run.error ? [[name(run), ...Array(12).fill('–'), run.error]]
    : Object.entries(run.summary ?? {}).map(([lang, s]) => [name(run), number(run.threads.used), megabytes(run.downloadBytes?.model),
      megabytes(run.downloadBytes?.runtime), number(run.loadMs), megabytes(run.peakMemory?.wasmBytes), megabytes(run.peakMemory?.browserBytesAtEnd),
      `${lang} ×${s.clips}`, percent(s.wer), percent(s.cer), number(s.rtf, 3), number(s.endToFinalMsMedian), number(s.endToFinalMsMax), '']))));
  fill($('clips'), ['Candidate', 'Clip', 'RTF', 'End to final ms', 'WER', 'CER', 'Transcript', 'Reference'], [
    ...results.mic.map((m) => [`${CANDIDATES[m.candidate].label} (${m.variant})`, 'mic', '–', number(m.endToFinalMs), '–', '–', m.transcript, '']),
    ...results.runs.flatMap((run) => run.clips.map((clip) => [name(run), clip.id, number(clip.rtf, 3), number(clip.endToFinalMs),
      percent(clip.wer), percent(clip.cer), clip.error ?? clip.transcript ?? '', clip.reference]))]);
}

// --- Microphone: real clock, one result per speech segment ---
let micSession = null;

async function startMic() {
  const [candidate, variant] = $('mic-choice').value.split(':');
  const lang = $('mic-lang').value;
  const session = (micSession = { worker: openWorker() });
  status('Loading the recogniser');
  const { streaming } = await session.worker.call('load', { candidate, threads: variant === 'single' ? 1 : MULTI_THREADS });
  const vad = await getVad();
  vad.reset();
  session.media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
  session.audio = new AudioContext({ sampleRate: SAMPLE_RATE });
  await session.audio.audioWorklet.addModule('mic-worklet.js');
  const node = new AudioWorkletNode(session.audio, 'frames', { numberOfOutputs: 0 });
  session.audio.createMediaStreamSource(session.media).connect(node);

  const segmenter = new Segmenter();
  const frames = [];
  let origin = null; // wall time of sample 0
  let queue = Promise.resolve();
  const slice = (from, to) => {
    const pcm = new Float32Array((to - from) * FRAME);
    frames.slice(from, to).forEach((frame, index) => pcm.set(frame, index * FRAME));
    return pcm;
  };
  const handle = async (frame) => {
    if (micSession !== session) return;
    frames.push(frame);
    const segment = segmenter.push(await vad.probability(frame));
    if (streaming) $('partial').textContent = await session.worker.call('push', { pcm: frame });
    if (!segment) return;
    const transcript = streaming ? await session.worker.call('finish')
      : await session.worker.call('decode', { pcm: slice(Math.max(0, segment.start / FRAME - 6), segment.closedAt / FRAME), lang });
    results.mic.push({ candidate, variant, lang, transcript, speechMs: (segment.end - segment.start) / 16,
      endToFinalMs: performance.now() - (origin + segment.end / 16) });
    $('partial').textContent = '';
    render();
  };
  node.port.onmessage = ({ data }) => {
    origin ??= performance.now() - FRAME / 16;
    queue = queue.then(() => handle(data)).catch((error) => {
      if (micSession !== session) return;
      stopMic();
      status(error.message, true);
    });
  };
  status('Listening. Speak, then pause.');
}

function stopMic() {
  const session = micSession;
  micSession = null;
  session?.media?.getTracks().forEach((track) => track.stop());
  session?.audio?.close();
  session?.worker.close();
  $('mic').textContent = 'Record from microphone';
  $('run').disabled = false;
}

// --- Wiring ---
const withButton = (button, action) => async () => {
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    status(error.message, true);
  } finally {
    button.disabled = false;
  }
};

$('environment').textContent = `crossOriginIsolated: ${self.crossOriginIsolated}. Logical threads: ${navigator.hardwareConcurrency}. `
  + `Multi-threaded runs ask for ${MULTI_THREADS}. Device memory: ${navigator.deviceMemory ?? 'not exposed'} GB.`;
for (const [id, { label, model }] of Object.entries(CANDIDATES)) {
  for (const variant of VARIANTS) {
    const choice = document.createElement('label');
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true, value: `${id}:${variant}` });
    choice.append(box, ` ${label}, ${variant}-threaded`);
    choice.title = model;
    $('choices').append(choice);
    $('mic-choice').append(new Option(`${label}, ${variant}-threaded`, `${id}:${variant}`));
  }
}
$('manifest').value = new URLSearchParams(location.search).get('manifest') ?? $('manifest').value;

$('run').onclick = withButton($('run'), async () => {
  const { manifest, clips } = await loadClips($('manifest').value);
  if (!clips.length) throw new Error('The manifest lists no clips.');
  Object.assign(results, { clipSet: manifest.set, note: manifest.note ?? '', runs: [] });
  for (const box of $('choices').querySelectorAll('input:checked')) await runCandidate(...box.value.split(':'), clips);
  status('Finished. Export the JSON.');
});

$('mic').onclick = withButton($('mic'), async () => {
  if (micSession) {
    stopMic();
    status('Stopped.');
    return;
  }
  $('run').disabled = true;
  try {
    await startMic();
    $('mic').textContent = 'Stop recording';
  } catch (error) {
    stopMic();
    throw error;
  }
});

$('export').onclick = () => {
  results.machine.label = $('label').value.trim();
  if (!results.machine.label) {
    status('Type the machine name first, so the result can be told apart later.', true);
    $('label').focus();
    return;
  }
  const slug = results.machine.label.normalize('NFD').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  const url = URL.createObjectURL(new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' }));
  const mode = self.crossOriginIsolated ? 'isolated' : 'plain';
  Object.assign(document.createElement('a'), { href: url, download: `${results.clipSet || 'mic'}-${slug}-${mode}.json` }).click();
  URL.revokeObjectURL(url);
};
