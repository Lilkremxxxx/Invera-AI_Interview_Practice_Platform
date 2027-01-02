import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import models from "./src/lib/speech/models.json";
import { speechFileName, type SpeechFile } from "./src/lib/speech/speech-files";

export const SPEECH_DIR = path.resolve(__dirname, "public/assets/speech");

const isIntact = (data: Buffer, file: SpeechFile) => createHash("sha256").update(data).digest("hex") === file.sha256;

/** 70 MB in all, so they are fetched for a build and not kept in Git. */
export async function fetchSpeechModels(dir = SPEECH_DIR) {
  mkdirSync(dir, { recursive: true });
  await Promise.all(Object.values(models.files).map(async (file) => {
    const target = path.join(dir, speechFileName(file));
    if (existsSync(target) && isIntact(readFileSync(target), file)) return;
    const response = await fetch(models.source + file.name);
    if (!response.ok) throw new Error(`Speech model ${file.name}: HTTP ${response.status}`);
    const data = Buffer.from(await response.arrayBuffer());
    if (!isIntact(data, file)) throw new Error(`Speech model ${file.name} does not match its pinned SHA-256`);
    writeFileSync(target, data);
  }));
}
