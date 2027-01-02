import { useEffect, useSyncExternalStore } from 'react';

import models from './models.json';
import type { WorkerReply, WorkerRequest } from './speech.worker';

export type SpeechLanguage = 'vi' | 'en';
/** "off": this device cannot do it, so recordings go to the server instead. */
export type SpeechModelState = { status: 'loading'; percent: number } | { status: 'ready' } | { status: 'off' };

const SAMPLE_RATE = 16_000;
// Two minutes of speech take about 12 seconds on a laptop.
const ANSWER_LIMIT_MS = 90_000;
// How long a finished recording waits for the rest of the download. After that it is sent as it is, before the user leaves.
const MODEL_LIMIT_MS = 5_000;

interface Session {
  language: SpeechLanguage;
  worker: Worker;
  ready: Promise<void>;
  answers: Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>;
}

let session: Session | undefined;
let state: SpeechModelState = { status: 'off' };
let nextId = 1;
const listeners = new Set<() => void>();

const setState = (next: SpeechModelState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

const canRunHere = () => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'
  && typeof DecompressionStream !== 'undefined' && typeof OfflineAudioContext !== 'undefined' && !!globalThis.crypto?.subtle
  // Someone who asked the browser to save data should not get a 35 MB download.
  && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/** Downloads and starts the model of a language. Calling it again while that one is loading or ready changes nothing. */
export function loadSpeechModel(language: SpeechLanguage) {
  if (session?.language === language || !canRunHere()) return;
  session?.worker.terminate();

  const worker = new Worker(new URL('./speech.worker.ts', import.meta.url), { type: 'module' });
  const answers: Session['answers'] = new Map();
  const total = models.files[language].bytes + models.files.vad.bytes;
  const ready = new Promise<void>((resolve, reject) => {
    const fail = (message: string) => {
      console.warn('Speech recognition on this device is off:', message);
      const error = new Error(message);
      reject(error);
      answers.forEach((answer) => answer.reject(error));
      worker.terminate();
      // `session` stays, so a broken device does not download the model again for every question.
      if (session?.worker === worker) setState({ status: 'off' });
    };
    worker.onerror = (event) => fail(event.message);
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      switch (data.type) {
        case 'progress':
          return setState({ status: 'loading', percent: Math.min(99, Math.floor((data.loaded / total) * 100)) });
        case 'ready':
          setState({ status: 'ready' });
          return resolve();
        case 'words':
          answers.get(data.id)?.resolve(data.text);
          answers.delete(data.id);
          return;
        case 'failed':
          return fail(data.message);
      }
    };
  });
  ready.catch(() => undefined);
  session = { language, worker, ready, answers };
  setState({ status: 'loading', percent: 0 });
  worker.postMessage({ language } satisfies WorkerRequest);
}

async function toSamples(recording: Blob): Promise<Float32Array> {
  // Decoding resamples to the rate of the context.
  const audio = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await recording.arrayBuffer());
  const samples = audio.getChannelData(0).slice();
  for (let channel = 1; channel < audio.numberOfChannels; channel += 1) {
    audio.getChannelData(channel).forEach((value, index) => { samples[index] += value; });
  }
  return audio.numberOfChannels > 1 ? samples.map((value) => value / audio.numberOfChannels) : samples;
}

/** The words of a recording, without it leaving this device. Rejects when that cannot be done in time. */
export async function recogniseOnDevice(recording: Blob, language: SpeechLanguage): Promise<string> {
  loadSpeechModel(language);
  const current = session;
  if (!current || state.status === 'off') throw new Error('Speech recognition on this device is off');

  const timeouts: number[] = [];
  const limit = (ms: number, message: string) => new Promise<never>((_, reject) => {
    timeouts.push(window.setTimeout(() => reject(new Error(message)), ms));
  });
  const recognise = async () => {
    await Promise.race([current.ready, limit(MODEL_LIMIT_MS, 'The speech model is still loading')]);
    const samples = await toSamples(recording);
    return new Promise<string>((resolve, reject) => {
      const id = nextId++;
      current.answers.set(id, { resolve, reject });
      current.worker.postMessage({ id, samples } satisfies WorkerRequest, [samples.buffer]);
    });
  };
  return Promise.race([recognise(), limit(ANSWER_LIMIT_MS, 'Speech recognition took too long')])
    .finally(() => timeouts.forEach((id) => window.clearTimeout(id)));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Starts loading the model as soon as the language is known, and says how far it is. */
export function useSpeechModel(language: SpeechLanguage | undefined): SpeechModelState {
  useEffect(() => {
    if (language) loadSpeechModel(language);
  }, [language]);
  return useSyncExternalStore(subscribe, () => state);
}
