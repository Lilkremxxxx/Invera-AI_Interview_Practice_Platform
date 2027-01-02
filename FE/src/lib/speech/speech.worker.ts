import portableUrl from '@/assets/tinyasr/tinyasr.wasm?url';
import relaxedUrl from '@/assets/tinyasr/tinyasr-relaxed.wasm?url';
import { createRecogniser, type Recogniser } from './engine';
import models from './models.json';
import { speechFileUrl, type SpeechFile } from './speech-files';

export type WorkerRequest = { language: 'vi' | 'en' } | { id: number; samples: Float32Array };
export type WorkerReply =
  | { type: 'progress'; loaded: number }
  | { type: 'ready' }
  | { type: 'words'; id: number; text: string }
  | { type: 'failed'; message: string };

const CACHE = 'speech-models';
const reply = (message: WorkerReply) => self.postMessage(message);

const toHex = (hash: ArrayBuffer) => Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');

async function download(file: SpeechFile, onBytes: (count: number) => void) {
  const response = await fetch(speechFileUrl(file));
  if (!response.ok || !response.body) throw new Error(`${file.name}: HTTP ${response.status}`);
  const data = new Uint8Array(file.bytes);
  let at = 0;
  const reader = response.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    data.set(part.value, at);
    at += part.value.length;
    onBytes(part.value.length);
  }
  // Also catches a page sent in place of a missing file.
  if (toHex(await crypto.subtle.digest('SHA-256', data)) !== file.sha256) throw new Error(`${file.name} is damaged`);
  return data;
}

/** From this browser's own storage when it is there. A browser without storage, or with a full one, downloads it each time. */
async function getFile(file: SpeechFile, onBytes: (count: number) => void) {
  const url = speechFileUrl(file);
  const cache = await caches.open(CACHE).catch(() => null);
  const stored = await cache?.match(url);
  let data: Uint8Array<ArrayBuffer>;
  if (stored) {
    data = new Uint8Array(await stored.arrayBuffer());
    onBytes(data.length);
  } else {
    data = await download(file, onBytes);
    await cache?.put(url, new Response(data)).catch(() => undefined);
  }
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** The relaxed build takes half the time, in the browsers that have those instructions. */
async function compileEngine() {
  const read = async (url: string) => (await fetch(url)).arrayBuffer();
  const relaxed = await read(relaxedUrl);
  return WebAssembly.compile(WebAssembly.validate(relaxed) ? relaxed : await read(portableUrl));
}

async function load(language: 'vi' | 'en') {
  let loaded = 0;
  const onBytes = (count: number) => reply({ type: 'progress', loaded: loaded += count });
  const [engine, model, vad] = await Promise.all([
    compileEngine(), getFile(models.files[language], onBytes), getFile(models.files.vad, onBytes),
  ]);
  return createRecogniser(await WebAssembly.instantiate(engine), model, vad, language);
}

let recogniser: Recogniser | undefined;

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if ('language' in data) {
      recogniser = await load(data.language);
      reply({ type: 'ready' });
    } else {
      const words = recogniser!.recognise(data.samples);
      reply({ type: 'words', id: data.id, text: words.map(({ text }) => text).join(' ') });
    }
  } catch (error) {
    reply({ type: 'failed', message: String(error) });
  }
};
