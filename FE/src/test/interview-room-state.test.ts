import { describe, expect, it, vi } from "vitest";

import { getRoomCopy } from "@/pages/interview-room/copy";
import { createMicLevel } from "@/pages/interview-room/mic-level";
import { getOrbState, getRoomPhase, type RoomFacts, type RoomPhase } from "@/pages/interview-room/room-state";

const facts = (overrides: Partial<RoomFacts> = {}): RoomFacts => ({
  device: "ready", isRecording: false, hasTimedOut: false, isFollowUp: false, isCompleting: false, isUploading: false, ...overrides,
});

describe("room phase", () => {
  it.each<[string, Partial<RoomFacts>, RoomPhase, string]>([
    ["nothing going on", {}, "ready", "idle"],
    ["models still loading", { device: "loading" }, "loading", "thinking"],
    ["waiting for the camera permission", { device: "opening" }, "opening", "thinking"],
    ["camera turned off", { device: "off" }, "off", "idle"],
    ["permission refused", { device: "blocked" }, "blocked", "idle"],
    ["recording", { isRecording: true }, "recording", "listening"],
    ["an earlier answer still uploading", { isUploading: true }, "ready", "idle"],
    ["time up", { hasTimedOut: true }, "timeUp", "idle"],
    ["time up matters more than the camera", { hasTimedOut: true, device: "blocked" }, "timeUp", "idle"],
    ["follow-up after a timed-out answer", { hasTimedOut: true, isFollowUp: true }, "followUp", "idle"],
    ["recording during a follow-up", { hasTimedOut: true, isFollowUp: true, isRecording: true }, "recording", "listening"],
    ["last answer uploading", { isCompleting: true, isUploading: true }, "sending", "thinking"],
    ["session being completed", { isCompleting: true }, "completing", "thinking"],
  ])("%s", (_name, overrides, phase, orb) => {
    expect(getRoomPhase(facts(overrides))).toBe(phase);
    expect(getOrbState(phase)).toBe(orb);
  });
});

describe("room copy", () => {
  it.each(["vi", "en"] as const)("has no exclamation marks and no camera in microphone sessions (%s)", (language) => {
    const copy = getRoomCopy(language);
    const phases: RoomPhase[] = [
      "ready", "loading", "opening", "off", "blocked", "failed", "unsupported", "recording", "timeUp", "followUp", "sending", "completing",
    ];
    const text = (mode: string) => phases
      .flatMap((phase) => [false, true].map((isLast) => JSON.stringify(copy.status(phase, { mode, isLast, questionNumber: 1 }))))
      .join();
    expect(text("camera") + JSON.stringify(copy)).not.toMatch(/!/);
    // Loading and off only exist with a camera.
    expect(JSON.stringify(["ready", "opening", "blocked", "failed", "unsupported", "recording", "timeUp"].map(
      (phase) => copy.status(phase as RoomPhase, { mode: "audio", isLast: false, questionNumber: 1 }),
    ))).not.toMatch(/camera/i);
  });
});

describe("microphone level", () => {
  const fakeContext = (amplitude: number) => {
    const close = vi.fn(async () => {});
    const connect = vi.fn();
    vi.stubGlobal("AudioContext", class {
      state = "running";
      close = close;
      createMediaStreamSource = () => ({ connect });
      createAnalyser = () => ({ fftSize: 0, getFloatTimeDomainData: (samples: Float32Array) => samples.fill(amplitude) });
    });
    return { close, connect };
  };
  const stream = {} as MediaStream;

  it("is 0 without a stream, and never opens an audio context for it", () => {
    vi.stubGlobal("AudioContext", vi.fn());
    const level = createMicLevel({ current: null });
    expect(level.current).toBe(0);
    expect(AudioContext).not.toHaveBeenCalled();
  });

  it.each([[0, 0], [0.001, 0], [0.1, 0.75], [1, 1]])("turns an amplitude of %f into %f", (amplitude, expected) => {
    fakeContext(amplitude);
    expect(createMicLevel({ current: stream }).current).toBeCloseTo(expected, 2);
  });

  it("follows the stream and lets go of the old one", () => {
    const { close, connect } = fakeContext(0.1);
    const ref: { current: MediaStream | null } = { current: stream };
    const level = createMicLevel(ref);
    void level.current;
    void level.current;
    expect(connect).toHaveBeenCalledTimes(1);
    ref.current = null;
    expect(level.current).toBe(0);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("stays at 0 when the browser refuses, without trying on every frame", () => {
    const AudioContextMock = vi.fn(() => { throw new Error("no audio track"); });
    vi.stubGlobal("AudioContext", AudioContextMock);
    const level = createMicLevel({ current: stream });
    expect([level.current, level.current]).toEqual([0, 0]);
    expect(AudioContextMock).toHaveBeenCalledTimes(1);
  });
});
