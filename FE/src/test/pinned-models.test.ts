import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MODELS_DIR, verifyModels } from "../../pinned-models";

describe("verifyModels", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "models-"));
    for (const name of ["face_landmarker.task", "pose_landmarker_lite.task"]) {
      copyFileSync(path.join(MODELS_DIR, name), path.join(dir, name));
    }
  });
  afterEach(() => rmSync(dir, { recursive: true }));

  it("accepts the committed models", () => {
    expect(() => verifyModels(dir)).not.toThrow();
  });

  it("names the file and both hashes when a model was changed", () => {
    writeFileSync(path.join(dir, "pose_landmarker_lite.task"), "tampered");
    expect(() => verifyModels(dir)).toThrow(/pose_landmarker_lite\.task.*expected 59929e1d.*got [0-9a-f]{64}/s);
  });

  it("fails when a model is missing", () => {
    rmSync(path.join(dir, "face_landmarker.task"));
    expect(() => verifyModels(dir)).toThrow(/face_landmarker\.task/);
  });
});
