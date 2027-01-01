// Downloads the runtimes and models into vendor/ and models/ (both gitignored), from official sources only.
//   node fetch.mjs                  runtimes and browser models
//   node fetch.mjs --public-clips   also a few FLEURS clips (CC-BY-4.0) for a smoke run
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { Readable } from 'node:stream';
import path from 'node:path';

const ROOT = import.meta.dirname;
const MOONSHINE_CDN = 'https://download.moonshine.ai/model/tiny-streaming-vi/quantized_26_08_24';
const PHOWHISPER = 'https://huggingface.co/onnx-community/PhoWhisper-base-ONNX/resolve/41a94b878c46ec2ab28e0ebea0915369f0758380';
const SHERPA = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';
const FLEURS = 'https://huggingface.co/datasets/google/fleurs/resolve/main/data';

const each = (base, dir, names) => names.map((name) => ({ url: `${base}/${name}`, to: `${dir}/${name}` }));

const FILES = [
  ...each(MOONSHINE_CDN, 'models/moonshine-tiny-streaming-vi', ['adapter.ort', 'cross_kv.ort', 'decoder_kv.ort',
    'encoder.ort', 'frontend.model.ort', 'frontend.weights.ort', 'streaming_config.json', 'tokenizer.bin']),
  ...each(PHOWHISPER, 'models/onnx-community/PhoWhisper-base-ONNX', ['config.json', 'generation_config.json',
    'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json',
    'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx']),
  { url: 'https://raw.githubusercontent.com/snakers4/silero-vad/v5.1.2/src/silero_vad/data/silero_vad.onnx',
    to: 'models/silero_vad_v5.onnx' },
];

// `strip` is the folder inside the archive whose `keep` files land in `to`.
const ARCHIVES = [
  { url: 'https://github.com/moonshine-ai/moonshine/releases/download/v0.1.6/moonshine-voice-wasm.tar.gz',
    strip: 'dist', to: 'vendor/moonshine' },
  { url: `${SHERPA}/v2.0.4/sherpa-onnx-wasm-2.0.4-vad-asr-whisper-tiny-en-silero-vad.tar.bz2`,
    strip: 'sherpa-onnx-wasm-2.0.4-vad-asr-whisper-tiny-en-silero-vad', to: 'vendor/sherpa',
    keep: ['sherpa-onnx-asr.js', 'sherpa-onnx-wasm-main-vad-asr.js', 'sherpa-onnx-wasm-main-vad-asr.wasm'] },
  { url: `${SHERPA}/asr-models/sherpa-onnx-zipformer-vi-int8-2025-04-20.tar.bz2`,
    strip: 'sherpa-onnx-zipformer-vi-int8-2025-04-20', to: 'models/zipformer-vi-int8-2025-04-20',
    keep: ['encoder-epoch-12-avg-8.int8.onnx', 'decoder-epoch-12-avg-8.onnx', 'joiner-epoch-12-avg-8.int8.onnx', 'tokens.txt'] },
  { url: 'https://registry.npmjs.org/@huggingface/transformers/-/transformers-4.4.0.tgz',
    strip: 'package/dist', to: 'vendor/transformers', keep: ['transformers.min.js'] },
  { url: 'https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.1.tgz',
    strip: 'package/dist', to: 'vendor/ort', keep: ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs',
      'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm'] },
];

async function download(url, target) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  const sha = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  console.log(`${bytes.length}\tsha256:${sha}\t${url}`);
}

async function fetchArchive({ url, strip, to, keep }) {
  const target = path.join(ROOT, to);
  if (existsSync(target)) return;
  await mkdir(path.join(ROOT, 'vendor'), { recursive: true });
  const work = await mkdtemp(path.join(ROOT, 'vendor', '.tmp-'));
  try {
    const name = url.split('/').at(-1);
    await download(url, path.join(work, name));
    // Relative names and cwd, because GNU tar reads "C:" as a remote host.
    execFileSync('tar', ['-xf', name], { cwd: work, stdio: ['ignore', 'ignore', 'pipe'] });
    const source = path.join(work, strip);
    await mkdir(target, { recursive: true });
    if (!keep) await cp(source, target, { recursive: true });
    else for (const file of keep) await cp(path.join(source, file), path.join(target, file));
  } catch (error) {
    await rm(target, { recursive: true, force: true });
    throw error;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

/** Reads the first `count` wanted files out of a remote .tar.gz, then drops the connection. */
async function takeFromTar(url, wanted, count, onFile) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  const source = Readable.fromWeb(response.body);
  let buffer = Buffer.alloc(0);
  let taken = 0;
  for await (const chunk of source.pipe(createGunzip())) {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 512) {
      const size = parseInt(buffer.toString('latin1', 124, 136), 8) || 0;
      const total = 512 + Math.ceil(size / 512) * 512;
      if (buffer.length < total) break;
      const name = path.posix.basename(buffer.toString('utf8', 0, 100).replace(/\0.*$/s, ''));
      if (wanted(name)) {
        await onFile(name, buffer.subarray(512, 512 + size));
        if (++taken === count) return void source.destroy();
      }
      buffer = buffer.subarray(total);
    }
  }
}

async function fetchPublicClips() {
  const dir = path.join(ROOT, 'clips/public');
  if (existsSync(path.join(dir, 'manifest.json'))) return;
  await mkdir(dir, { recursive: true });
  const clips = [];
  for (const [config, lang, count] of [['vi_vn', 'vi', 6], ['en_us', 'en', 3]]) {
    const tsv = await (await fetch(`${FLEURS}/${config}/dev.tsv`)).text();
    const rows = new Map(tsv.trim().split('\n').map((line) => line.split('\t')).map((c) => [c[1], { sentence: c[0], text: c[2] }]));
    const seen = new Set(); // FLEURS has several speakers per sentence
    const wanted = (name) => rows.has(name) && !seen.has(rows.get(name).sentence);
    await takeFromTar(`${FLEURS}/${config}/audio/dev.tar.gz`, wanted, count, async (name, bytes) => {
      seen.add(rows.get(name).sentence);
      const file = `${lang}-${name}`;
      await writeFile(path.join(dir, file), bytes);
      clips.push({ id: file.replace('.wav', ''), file, lang, reference: rows.get(name).text });
      console.log(`${bytes.length}\t${config}\t${name}`);
    });
  }
  const manifest = { set: 'public-smoke', note: 'smoke run on public clips, one machine',
    source: 'google/fleurs dev split, CC-BY-4.0, https://huggingface.co/datasets/google/fleurs', clips };
  await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
}

for (const { url, to } of FILES) if (!existsSync(path.join(ROOT, to))) await download(url, path.join(ROOT, to));
for (const archive of ARCHIVES) await fetchArchive(archive);
if (process.argv.includes('--public-clips')) await fetchPublicClips();
console.log('Done.');
