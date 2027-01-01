import { describe, expect, it } from "vitest";

import { summarizeTelemetry } from "@/components/interview/telemetry/summary";
import type { TelemetryFrame } from "@/components/interview/telemetry/types";

const frame = (overrides: Partial<TelemetryFrame> = {}): TelemetryFrame => ({
  gaze: true,
  smile: false,
  slouch: false,
  shoulderPos: { x: 0.5, y: 0.5 },
  emotion: "neutral",
  isBlinking: false,
  headYaw: 0,
  tensionScore: 0,
  ...overrides,
});
const silent = { speechWpm: 0, fillerCount: 0, pauseCount: 0 };
const confidence = (history: TelemetryFrame[], speech = silent) =>
  summarizeTelemetry(history, speech, 0, 0).presentationConfidence;

describe("summarizeTelemetry", () => {
  it("passes speech numbers, gestures and duration through", () => {
    expect(summarizeTelemetry([], { speechWpm: 120, fillerCount: 2, pauseCount: 1 }, 4, 31)).toMatchObject({
      speakingPace: 120, fillerWordsCount: 2, longPausesCount: 1, handGestures: 4, recordingDurationSec: 31,
    });
  });

  it("rounds ratios to two decimals", () => {
    const history = [frame({ gaze: false, smile: true, slouch: true }), frame(), frame()];
    expect(summarizeTelemetry(history, silent, 0, 0)).toMatchObject({
      gazeRatio: 0.67, smileRatio: 0.33, slouchRatio: 0.33, bodyPostureScore: 0.67,
    });
  });

  it("caps fidgeting at 1 and the blink ratio at 0.15", () => {
    const history = Array.from({ length: 40 }, (_, i) => frame({ shoulderPos: { x: i % 2, y: 0.5 }, isBlinking: true }));
    expect(summarizeTelemetry(history, silent, 0, 0)).toMatchObject({ fidgetRatio: 1, blinkRatio: 0.15 });
  });

  it("rates the same movement as before analyses went from 20 to 8 a second", () => {
    // 0.01 per step: the sum at 8 a second is half of what 20 a second gave, and the ratio has to match the old 15 * sum.
    const history = Array.from({ length: 81 }, (_, i) => frame({ shoulderPos: { x: 0.5 + (i % 2) * 0.01, y: 0.5 } }));
    expect(summarizeTelemetry(history, silent, 0, 0).fidgetRatio).toBe(0.24);
  });

  it.each([
    [0, 55], [60, 60], [69, 60], [70, 67], [89, 67], [90, 75], [140, 75], [141, 67], [165, 67], [166, 60],
  ])("scores a pace of %i wpm as %i", (speechWpm, expected) => {
    expect(confidence([], { ...silent, speechWpm })).toBe(expected);
  });

  it("takes 3 points per filler word, down to zero", () => {
    expect(confidence([], { ...silent, fillerCount: 2 })).toBe(49);
    expect(confidence([], { ...silent, fillerCount: 50 })).toBe(35);
  });

  it("caps the blink, head movement and tension penalties at 8, 7 and 5", () => {
    expect(confidence([frame({ isBlinking: true })])).toBe(55 - 8);
    expect(confidence([frame({ headYaw: -50 })])).toBe(55 - 7);
    expect(confidence([frame({ tensionScore: 1 })])).toBe(55 - 5);
  });
});
