import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

export const MODELS_DIR = path.resolve(__dirname, "src/assets/mediapipe");

const SHA256 = {
  "face_landmarker.task": "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
  "pose_landmarker_lite.task": "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
};

export function verifyModels(dir = MODELS_DIR) {
  for (const [name, expected] of Object.entries(SHA256)) {
    const actual = createHash("sha256").update(readFileSync(path.join(dir, name))).digest("hex");
    if (actual !== expected) {
      throw new Error(`MediaPipe model ${name} does not match its pinned SHA-256.\n  expected ${expected}\n  got ${actual}`);
    }
  }
}
