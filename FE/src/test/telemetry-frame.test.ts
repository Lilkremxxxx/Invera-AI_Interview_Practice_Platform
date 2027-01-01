import { describe, expect, it, vi } from "vitest";

import {
  averageBrightness,
  classifyFraming,
  estimateHeadYaw,
  readExpression,
  readFraming,
  type Landmark,
} from "@/components/interview/telemetry/face";
import { areHandsRaised, readShoulders } from "@/components/interview/telemetry/pose";

const shapes = (scores: Record<string, number>) =>
  Object.entries(scores).map(([categoryName, score]) => ({ categoryName, score }));
const points = (byIndex: Record<number, Landmark>) => Object.assign([] as Landmark[], byIndex);

describe("readExpression", () => {
  it("reads a resting face as neutral with eye contact", () => {
    expect(readExpression([])).toEqual({ smile: false, gaze: true, emotion: "neutral", isBlinking: false, tensionScore: 0 });
  });

  it("averages both sides and treats the smile threshold as exclusive", () => {
    expect(readExpression(shapes({ mouthSmileLeft: 0.16 })).smile).toBe(false);
    expect(readExpression(shapes({ mouthSmileLeft: 0.17 })).smile).toBe(true);
  });

  it("loses eye contact when the mean gaze offset reaches 0.2", () => {
    expect(readExpression(shapes({ eyeLookInLeft: 0.79 })).gaze).toBe(true);
    expect(readExpression(shapes({ eyeLookInLeft: 0.4, eyeLookOutRight: 0.4 })).gaze).toBe(false);
  });

  it("prefers happy over surprised over stressed", () => {
    const stressed = { mouthFrownLeft: 0.5 };
    const surprised = { ...stressed, jawOpen: 0.31 };
    expect(readExpression(shapes(stressed)).emotion).toBe("stressed");
    expect(readExpression(shapes(surprised)).emotion).toBe("surprised");
    expect(readExpression(shapes({ ...surprised, mouthSmileLeft: 1 })).emotion).toBe("happy");
  });

  it("detects a blink on either eye and averages the four tension signals", () => {
    const result = readExpression(shapes({
      eyeBlinkRight: 0.51, browDownLeft: 0.4, mouthPressLeft: 0.4, browInnerUp: 0.2, noseSneerRight: 0.4,
    }));
    expect(result.isBlinking).toBe(true);
    expect(result.tensionScore).toBeCloseTo(0.2);
  });
});

describe("face geometry", () => {
  it("measures yaw from the nose, or 0 without the points", () => {
    expect(estimateHeadYaw(points({ 1: { x: 0.55, y: 0 }, 168: { x: 0.5, y: 0 } }))).toBeCloseTo(5);
    expect(estimateHeadYaw([])).toBe(0);
  });

  it.each([
    [0.3, 0.5, true, "too-dark"],
    [0.43, 0.5, false, "too-close"],
    [0.07, 0.5, false, "too-far"],
    [0.3, 0.27, false, "off-center"],
    [0.3, 0.73, false, "off-center"],
    [0.42, 0.28, false, "ok"],
  ] as const)("classifies width %f at %f (dark: %s) as %s", (width, center, dark, expected) => {
    expect(classifyFraming(width, center, dark)).toBe(expected);
  });

  it("weights luma and falls back to mid-grey without pixels", () => {
    expect(averageBrightness([255, 0, 0, 255])).toBeCloseTo(76.245);
    expect(averageBrightness([])).toBe(128);
  });

  it("clamps the sampled area to the canvas and ignores unreadable pixels", () => {
    const outline = points({ 10: { x: 0, y: -0.1 }, 152: { x: 0, y: 1.2 }, 234: { x: 0.3, y: 0 }, 454: { x: 0.6, y: 0 } });
    const getImageData = vi.fn(() => ({ data: [0, 0, 0, 255] }));
    expect(readFraming({ getImageData } as never, outline, 100, 100)).toBe("too-dark");
    expect(getImageData).toHaveBeenCalledWith(30, 0, 30, 100);
    getImageData.mockImplementation(() => { throw new Error("tainted"); });
    expect(readFraming({ getImageData } as never, outline, 100, 100)).toBe("ok");
    expect(readFraming({ getImageData } as never, [], 100, 100)).toBe("missing");
  });
});

describe("pose", () => {
  it("calls uneven shoulders slouching", () => {
    expect(readShoulders(points({ 11: { x: 0.4, y: 0.5 }, 12: { x: 0.6, y: 0.55 } }))?.slouch).toBe(false);
    expect(readShoulders(points({ 11: { x: 0.4, y: 0.5 }, 12: { x: 0.6, y: 0.57 } }))?.slouch).toBe(true);
    expect(readShoulders(points({ 11: { x: 0.4, y: 0.5 } }))).toBeNull();
  });

  it("needs a visible wrist above the shoulders, assuming mid-frame without shoulders", () => {
    expect(areHandsRaised(points({ 16: { x: 0, y: 0.4, visibility: 0.9 } }))).toBe(true);
    expect(areHandsRaised(points({ 16: { x: 0, y: 0.4, visibility: 0.5 } }))).toBe(false);
    expect(areHandsRaised(points({ 15: { x: 0, y: 0.6, visibility: 0.9 } }))).toBe(false);
    expect(areHandsRaised([])).toBe(false);
  });
});
