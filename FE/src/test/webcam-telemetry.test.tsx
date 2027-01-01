import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WebcamTelemetry } from "../components/interview/WebcamTelemetry";

// Characterisation tests: MediaPipe, the camera, the recorder and the canvas are faked; the maths is real.

const mediapipe = vi.hoisted(() => ({
  isSimdSupported: vi.fn(),
  createFace: vi.fn(),
  createPose: vi.fn(),
  detectFace: vi.fn(),
  detectPose: vi.fn(),
}));

vi.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { isSimdSupported: mediapipe.isSimdSupported },
  FaceLandmarker: { createFromOptions: mediapipe.createFace },
  PoseLandmarker: { createFromOptions: mediapipe.createPose },
}));

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  static isTypeSupported = vi.fn((_type: string) => true);
  state = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start = vi.fn(() => { this.state = "recording"; });
  stop = vi.fn(() => {
    this.state = "inactive";
    // Like a real recorder: both events come later, after React has run the effects of the same update.
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(["tail"]) });
      this.onstop?.();
    });
  });
  constructor(public stream: MediaStream, public options: MediaRecorderOptions) {
    FakeMediaRecorder.instances.push(this);
  }
  get mimeType() { return `${this.options.mimeType};codecs=opus`; }
}

const NOW = new Date("2026-05-05T00:00:00.000Z");

type Blendshapes = Record<string, number>;
const face = (blendshapes: Blendshapes = {}, { yaw = 0, left = 0.35, right = 0.65 } = {}) => {
  const landmarks: Array<{ x: number; y: number }> = [];
  landmarks[1] = { x: 0.5 + yaw, y: 0.5 };
  landmarks[168] = { x: 0.5, y: 0.4 };
  landmarks[10] = { x: 0.5, y: 0.2 };
  landmarks[152] = { x: 0.5, y: 0.8 };
  landmarks[234] = { x: left, y: 0.5 };
  landmarks[454] = { x: right, y: 0.5 };
  return {
    faceBlendshapes: [{ categories: Object.entries(blendshapes).map(([categoryName, score]) => ({ categoryName, score })) }],
    faceLandmarks: [landmarks],
  };
};
const noFace = { faceBlendshapes: [], faceLandmarks: [] };

const pose = ({ leftY = 0.6, rightY = 0.6, x = 0.5, wristY = 0.9, visibility = 1 } = {}) => {
  const landmarks: Array<{ x: number; y: number; visibility?: number }> = [];
  landmarks[11] = { x: x - 0.1, y: leftY };
  landmarks[12] = { x: x + 0.1, y: rightY };
  landmarks[15] = { x: 0.3, y: wristY, visibility };
  landmarks[16] = { x: 0.7, y: 0.9, visibility: 1 };
  return { landmarks: [landmarks] };
};
const noPose = { landmarks: [] };

describe("WebcamTelemetry", () => {
  let rafQueue: Map<number, FrameRequestCallback>;
  let frameTime = 1_000;
  let draw: string[];
  let pixel: number;
  let tracks: Array<{ stop: ReturnType<typeof vi.fn> }>;
  let getUserMedia: ReturnType<typeof vi.fn>;
  const onRecordingStart = vi.fn();
  const onRecordingStop = vi.fn();
  const onRecordingChunk = vi.fn();
  const onCameraReady = vi.fn();
  const onCameraClose = vi.fn();

  const ui = (props: Partial<React.ComponentProps<typeof WebcamTelemetry>> = {}) => (
    <WebcamTelemetry
      isRecording={false}
      language="en"
      answerText=""
      onRecordingStart={onRecordingStart}
      onRecordingStop={onRecordingStop}
      onRecordingChunk={onRecordingChunk}
      onCameraReady={onCameraReady}
      onCameraClose={onCameraClose}
      {...props}
    />
  );

  const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
  const openCamera = async (props: Parameters<typeof ui>[0] = {}) => {
    const view = render(ui(props));
    await vi.waitFor(async () => {
      await settle();
      expect(view.container.querySelector("video")).not.toBeNull();
    });
    return view;
  };
  const raf = (ms = 0) => act(async () => {
    frameTime += ms;
    const callbacks = [...rafQueue.values()];
    rafQueue.clear();
    callbacks.forEach((callback) => callback(frameTime));
  });
  /** The loop analyses a frame every 125 ms. */
  const analyse = async (faceResult: unknown, poseResult: unknown = pose()) => {
    mediapipe.detectFace.mockReturnValue(faceResult);
    mediapipe.detectPose.mockReturnValue(poseResult);
    await raf(125);
  };
  const seconds = async (count: number) => {
    for (let i = 0; i < count; i += 1) {
      await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    }
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date", "setInterval", "clearInterval", "performance"] });
    vi.clearAllMocks();
    mediapipe.isSimdSupported.mockResolvedValue(true);
    mediapipe.createFace.mockResolvedValue({ detectForVideo: mediapipe.detectFace });
    mediapipe.createPose.mockResolvedValue({ detectForVideo: mediapipe.detectPose });
    FakeMediaRecorder.instances = [];
    FakeMediaRecorder.isTypeSupported.mockReturnValue(true);
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);

    rafQueue = new Map();
    let nextId = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      nextId += 1;
      rafQueue.set(nextId, callback);
      return nextId;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => rafQueue.delete(id));

    tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
    getUserMedia = vi.fn(async () => ({ getTracks: () => tracks, getAudioTracks: () => [tracks[0]] }));
    vi.stubGlobal("MediaStream", class { constructor(public tracks: unknown[]) {} });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockReturnValue(false);

    draw = [];
    pixel = 200;
    let painted = false; // a cleared canvas reads back as black, whatever the camera sees
    const context = new Proxy({} as Record<string, unknown>, {
      get: (_target, name: string) => (...args: number[]) => {
        if (name === "getImageData") {
          draw.push(`getImageData(${args.join()})`);
          return { data: new Uint8ClampedArray(64).fill(painted ? pixel : 0) };
        }
        if (name === "drawImage") painted = true;
        if (name === "clearRect") painted = false;
        draw.push(`${name}(${args.map((arg) => (typeof arg === "number" ? Math.round(arg * 100) / 100 : `[${arg}]`)).join()})`);
      },
      set: (_target, name: string, value) => { draw.push(`${name}=${value}`); return true; },
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  });

  afterEach(() => {
    cleanup(); // before the media stubs go away
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("models and camera", () => {
    it("loads both models, then opens the camera on its own", async () => {
      const { container } = render(ui());
      expect(screen.getByText("Loading machine learning models...")).toBeInTheDocument();
      expect(screen.getByText("10% completed")).toBeInTheDocument();
      await vi.waitFor(async () => {
        await settle();
        expect(container.querySelector("video")).not.toBeNull();
      });
      // From the installed npm package, like the script, so the two are always one release.
      const vision = {
        wasmLoaderPath: "/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js",
        wasmBinaryPath: "/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm",
      };
      expect(mediapipe.createFace).toHaveBeenCalledWith(vision, {
        baseOptions: { modelAssetPath: "/src/assets/mediapipe/face_landmarker.task" },
        outputFaceBlendshapes: true,
        runningMode: "VIDEO",
      });
      expect(mediapipe.createPose).toHaveBeenCalledWith(vision, {
        baseOptions: { modelAssetPath: "/src/assets/mediapipe/pose_landmarker_lite.task" },
        runningMode: "VIDEO",
      });
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(getUserMedia).toHaveBeenCalledWith({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
        audio: true,
      });
      expect(onCameraReady).toHaveBeenCalledTimes(1);
      expect(rafQueue.size).toBe(0);
    });

    it("loads the other wasm pair in a browser without SIMD", async () => {
      mediapipe.isSimdSupported.mockResolvedValue(false);
      await openCamera();
      expect(mediapipe.createFace.mock.calls[0][0]).toEqual({
        wasmLoaderPath: "/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js",
        wasmBinaryPath: "/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm",
      });
    });

    it("opens the camera without analysis, and says so, when a model fails to load", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      mediapipe.createFace.mockRejectedValue(new Error("no wasm"));
      const { rerender } = await openCamera();
      expect(log).toHaveBeenCalledWith("Failed to load MediaPipe models:", expect.any(Error));
      expect(screen.queryByText("Loading machine learning models...")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Camera analysis is unavailable. You can still record your answers.");
      expect(onCameraReady).toHaveBeenCalledTimes(1);

      rerender(ui({ isRecording: true }));
      await raf();
      expect(screen.queryByText(/WPM|Analyzing/)).not.toBeInTheDocument();
      rerender(ui());
      await settle();
      expect(onRecordingStop).toHaveBeenCalledTimes(1);
    });

    it("opens the camera after 10 seconds without the models, and uses them from the next recording", async () => {
      vi.useRealTimers(); // or the next line keeps the old list
      vi.useFakeTimers({ now: NOW, toFake: ["Date", "setInterval", "clearInterval", "performance", "setTimeout", "clearTimeout"] });
      let deliver!: (landmarker: unknown) => void;
      mediapipe.createPose.mockReturnValue(new Promise((resolve) => { deliver = resolve; }));
      mediapipe.detectFace.mockReturnValue(noFace);
      mediapipe.detectPose.mockReturnValue(noPose);
      const unavailable = () => screen.queryByText(/Camera analysis is unavailable/);
      const { container, rerender } = render(ui());

      await seconds(9);
      expect(container.querySelector("video")).toBeNull();
      await seconds(1);
      await settle();
      expect(container.querySelector("video")).not.toBeNull();
      expect(unavailable()).toBeInTheDocument();

      rerender(ui({ isRecording: true }));
      await act(async () => deliver({ detectForVideo: mediapipe.detectPose }));
      await analyse(noFace, noPose);
      expect(mediapipe.detectFace).not.toHaveBeenCalled();
      expect(unavailable()).toBeInTheDocument();
      rerender(ui());
      await settle();
      expect(unavailable()).not.toBeInTheDocument();

      rerender(ui({ isRecording: true }));
      await analyse(noFace, noPose);
      expect(mediapipe.detectFace).toHaveBeenCalled();
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(onRecordingStop).toHaveBeenCalledTimes(1);
    });

    it("shows the camera error and lets the user retry", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      getUserMedia.mockRejectedValueOnce(new Error("Permission denied"));
      const { container } = render(ui());
      await vi.waitFor(async () => {
        await settle();
        expect(screen.getByText("Permission denied")).toBeInTheDocument();
      });
      expect(screen.getByText("Unable to open the camera.")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Start Camera" }));
      await settle();
      expect(container.querySelector("video")).not.toBeNull();
    });

    it("stays off after Stop Camera until the user starts it again", async () => {
      const { container } = await openCamera();
      fireEvent.click(screen.getByRole("button", { name: "Stop Camera" }));
      await settle();
      tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1));
      expect(onCameraClose).toHaveBeenCalledTimes(1);
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Camera is off")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Start Camera" }));
      await settle();
      expect(getUserMedia).toHaveBeenCalledTimes(2);
      expect(container.querySelector("video")).not.toBeNull();
    });

    it("releases a camera that is granted after the room was left", async () => {
      let grant!: (stream: unknown) => void;
      getUserMedia.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
      const { unmount } = render(ui());
      await vi.waitFor(async () => {
        await settle();
        expect(getUserMedia).toHaveBeenCalledTimes(1);
      });
      unmount();
      await act(async () => grant({ getTracks: () => tracks }));
      tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1));
      expect(onCameraReady).not.toHaveBeenCalled();
    });

    it("stops the tracks and the loop on unmount", async () => {
      const { rerender, unmount } = await openCamera();
      rerender(ui({ isRecording: true }));
      expect(rafQueue.size).toBe(1);
      unmount();
      tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1));
      expect(onCameraClose).toHaveBeenCalledTimes(1);
      expect(rafQueue.size).toBe(0);
    });
  });

  describe("recording", () => {
    it("records only the microphone track, in 1250 ms chunks, as webm or else mp4", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true }));
      const [recorder] = FakeMediaRecorder.instances;
      expect(recorder.stream).toEqual({ tracks: [tracks[0]] });
      expect(recorder.options).toEqual({ mimeType: "audio/webm" });
      expect(recorder.start).toHaveBeenCalledWith(1250);
      expect(onRecordingStart).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button", { name: "Stop Camera" })).toBeDisabled();

      recorder.ondataavailable!({ data: new Blob(["head-"]) });
      recorder.ondataavailable!({ data: new Blob([]) });
      rerender(ui());
      await settle();
      expect(onRecordingChunk).toHaveBeenCalledTimes(2);
      expect(onRecordingStop).toHaveBeenCalledTimes(1);
      const [blob] = onRecordingStop.mock.calls[0];
      expect([blob.size, blob.type]).toEqual([9, "audio/webm"]);

      FakeMediaRecorder.isTypeSupported.mockImplementation((type) => type === "audio/mp4"); // Safari before 18.4
      rerender(ui({ isRecording: true }));
      expect(FakeMediaRecorder.instances[1].options).toEqual({ mimeType: "audio/mp4" });
      rerender(ui());
      await settle();
      expect(onRecordingStop.mock.calls[1][0].type).toBe("audio/mp4");
    });

    it("does nothing when asked to record without a camera", () => {
      const { rerender } = render(ui());
      rerender(ui({ isRecording: true }));
      rerender(ui());
      expect(FakeMediaRecorder.instances).toHaveLength(0);
      expect(onRecordingStop).not.toHaveBeenCalled();
    });

    it("sends neutral defaults when no frame was analysed, and says that they are not measured", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true }));
      await seconds(3);
      rerender(ui());
      await settle();
      expect(onRecordingStop.mock.calls[0][1]).toEqual({
        gazeRatio: 1, smileRatio: 0, slouchRatio: 0, handGestures: 0, fidgetRatio: 0,
        happyRatio: 0, stressedRatio: 0, neutralRatio: 1, surprisedRatio: 0,
        speakingPace: 0, fillerWordsCount: 0, longPausesCount: 0,
        bodyPostureScore: 1, presentationConfidence: 55,
        blinkRatio: 0, avgHeadYaw: 0, avgTensionScore: 0, recordingDurationSec: 3,
      });
      expect(onRecordingStop.mock.calls[0][2]).toBe(true);
    });

    it("turns a scripted set of frames into the payload the backend scores", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true }));
      await analyse(face({ mouthSmileLeft: 0.5, mouthSmileRight: 0.3 }, { yaw: 0.05 }), pose({ wristY: 0.3 }));
      await analyse(face({ eyeWideLeft: 0.7 }), pose({ wristY: 0.3, x: 0.52 }));
      await analyse(
        face({ browDownLeft: 0.6, browDownRight: 0.4, mouthPressLeft: 0.4, browInnerUp: 0.5, noseSneerRight: 0.2, eyeBlinkLeft: 0.9 }, { yaw: -0.12 }),
        pose({ leftY: 0.5, rightY: 0.6, x: 0.5 }),
      );
      await analyse(face({ eyeLookInLeft: 0.5, eyeLookOutRight: 0.4 }), pose({ wristY: 0.3, visibility: 0.4 }));
      await analyse(face(), pose({ wristY: 0.3 }));
      await analyse(noFace, noPose);
      await seconds(2);
      rerender(ui());
      await settle();
      expect(onRecordingStop.mock.calls[0][2]).toBe(false);
      expect(onRecordingStop.mock.calls[0][1]).toMatchInlineSnapshot(`
        {
          "avgHeadYaw": 2.8,
          "avgTensionScore": 0.05,
          "blinkRatio": 0.15,
          "bodyPostureScore": 0.83,
          "fidgetRatio": 0.07,
          "fillerWordsCount": 0,
          "gazeRatio": 0.83,
          "handGestures": 2,
          "happyRatio": 0.17,
          "longPausesCount": 0,
          "neutralRatio": 0.5,
          "presentationConfidence": 42,
          "recordingDurationSec": 2,
          "slouchRatio": 0.17,
          "smileRatio": 0.17,
          "speakingPace": 0,
          "stressedRatio": 0.17,
          "surprisedRatio": 0.17,
        }
      `);
    });

    it("sends the duration and the speech numbers as they are when recording stops", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true, answerText: "um so I built it" }));
      await seconds(10);
      expect(screen.getByText("30 WPM")).toBeInTheDocument();
      rerender(ui({ answerText: "um so I built it" }));
      await settle();
      expect(onRecordingStop.mock.calls[0][1]).toMatchObject({
        speakingPace: 30, fillerWordsCount: 1, longPausesCount: 2, recordingDurationSec: 10,
      });

      rerender(ui({ isRecording: true }));
      await seconds(4);
      rerender(ui());
      await settle();
      expect(onRecordingStop.mock.calls[1][1]).toMatchObject({
        speakingPace: 0, fillerWordsCount: 0, longPausesCount: 0, recordingDurationSec: 4,
      });
    });

    it("reports the real duration when the recorder stops on its own", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true }));
      await seconds(7);
      await act(async () => FakeMediaRecorder.instances[0].stop());
      expect(onRecordingStop.mock.calls[0][1].recordingDurationSec).toBe(7);
    });
  });

  describe("live coaching", () => {
    const hud = () => ["WPM", "%"].map((unit) => screen.getByText(new RegExp(`${unit}$`)).textContent);

    it("prioritises framing, then eye contact, then posture, then pace", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true }));
      expect(screen.getByText("Analyzing presentation...")).toBeInTheDocument();
      expect(hud()).toEqual(["— WPM", "100%"]);

      await analyse(noFace);
      expect(screen.getByText("Face not detected")).toBeInTheDocument();
      pixel = 10;
      await analyse(face());
      expect(screen.getByText("Increase room lighting")).toBeInTheDocument();
      pixel = 200;
      await analyse(face({}, { left: 0.2, right: 0.7 }));
      expect(screen.getByText("Sit a bit farther")).toBeInTheDocument();
      await analyse(face({}, { left: 0.5, right: 0.55 }));
      expect(screen.getByText("Sit a bit closer")).toBeInTheDocument();
      await analyse(face({}, { left: 0.1, right: 0.3 }));
      expect(screen.getByText("Center your face")).toBeInTheDocument();
      await analyse(face({ eyeLookInLeft: 0.9 }), pose({ leftY: 0.5 }));
      expect(screen.getByText("Look at the camera")).toBeInTheDocument();
      await analyse(face(), pose({ leftY: 0.5 }));
      expect(screen.getByText("Sit up straight")).toBeInTheDocument();
      expect(hud()[1]).toBe("26%");
      await analyse(face({ mouthSmileLeft: 1 }));
      expect(screen.getByText("Analyzing presentation...")).toBeInTheDocument();
      expect(screen.getByText("Expression: Friendly")).toBeInTheDocument();
      expect(hud()[1]).toBe("45%");
      await analyse(face({ jawOpen: 0.4 }));
      expect(screen.getByText("Expression: Surprised")).toBeInTheDocument();
      await analyse(face({ mouthFrownLeft: 0.5 }));
      expect(screen.getByText("Expression: Stressed")).toBeInTheDocument();
    });

    it("rates the speaking pace from the transcript once nine seconds have passed", async () => {
      const words = (count: number) => Array(count).fill("word").join(" ");
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true, answerText: words(20) }));
      await seconds(8);
      expect(screen.getByText("Analyzing presentation...")).toBeInTheDocument();
      await seconds(1);
      expect(screen.getByText("Good pace!")).toBeInTheDocument();
      expect(hud()).toEqual(["133 WPM", "77%"]);
      rerender(ui({ isRecording: true, answerText: words(40) }));
      await seconds(1);
      expect(screen.getByText("Speak slower 🗣️")).toBeInTheDocument();
      expect(hud()).toEqual(["240 WPM", "61%"]);
      await seconds(30);
      expect(screen.getByText("Speak a bit faster 🗣️")).toBeInTheDocument();
      expect(hud()).toEqual(["60 WPM", "61%"]);
    });

    it("takes points off for filler words", async () => {
      const { rerender } = await openCamera();
      rerender(ui({ isRecording: true }));
      rerender(ui({ isRecording: true, answerText: "Um, like, you know it was actually fine" }));
      expect(hud()[1]).toBe("45%");
    });

    it("takes points off once for 'kiểu như'", async () => {
      const { rerender } = await openCamera({ language: "vi" });
      rerender(ui({ language: "vi", isRecording: true }));
      rerender(ui({ language: "vi", isRecording: true, answerText: "ừm kiểu như vậy" }));
      expect(hud()[1]).toBe("51%");
    });
  });

  describe("compact preview", () => {
    const onStatusChange = vi.fn();
    const statuses = () => onStatusChange.mock.calls.map(([status]) => status);
    const compact = { compact: true, onStatusChange };
    const refuse = (name: string) => getUserMedia.mockRejectedValueOnce(Object.assign(new Error("raw browser text"), { name }));

    it("reports each step until the camera is open, and shows no button before that", async () => {
      const view = render(ui(compact));
      expect(statuses()).toEqual(["loading"]);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      await vi.waitFor(async () => {
        await settle();
        expect(view.container.querySelector("video")).not.toBeNull();
      });
      expect(statuses()).toEqual(["loading", "opening", "ready"]);
      fireEvent.click(screen.getByRole("button", { name: "Stop Camera" }));
      await settle();
      expect(statuses().at(-1)).toBe("off");
    });

    it.each([["NotAllowedError", "blocked"], ["NotFoundError", "failed"]])("tells %s apart as %s, and can start again", async (name, status) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      refuse(name);
      const { container } = render(ui(compact));
      await vi.waitFor(async () => {
        await settle();
        expect(statuses().at(-1)).toBe(status);
      });
      expect(screen.queryByText("raw browser text")).not.toBeInTheDocument();
      const startCamera = onStatusChange.mock.calls.at(-1)![1];
      await act(async () => startCamera());
      expect(container.querySelector("video")).not.toBeNull();
    });

    it("shows only what needs correcting, in the language of the interface, and no live scores", async () => {
      const { rerender } = await openCamera(compact);
      rerender(ui({ ...compact, uiLanguage: "vi", isRecording: true }));
      expect(screen.queryByText(/WPM|%|Đang theo dõi/)).not.toBeInTheDocument();
      await analyse(noFace);
      expect(screen.getByText("Không thấy mặt bạn")).toBeInTheDocument();
      await analyse(face());
      expect(screen.queryByText("Không thấy mặt bạn")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Tắt Camera" })).toBeDisabled();
      rerender(ui(compact));
      await settle();
      expect(onRecordingStop.mock.calls[0][1]).toMatchObject({ gazeRatio: 1, recordingDurationSec: 1 });
    });

    it("says when the analysis is unavailable and keeps the camera", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      mediapipe.createPose.mockRejectedValue(new Error("no wasm"));
      await openCamera(compact);
      expect(screen.getByRole("status")).toHaveTextContent("Camera analysis is unavailable. You can still record your answers.");
      expect(statuses().at(-1)).toBe("ready");
    });
  });

  it("draws the face frame and the shoulders", async () => {
    const { rerender } = await openCamera();
    rerender(ui({ isRecording: true }));
    await analyse(face());
    expect(draw).toMatchInlineSnapshot(`
      [
        "clearRect(0,0,640,480)",
        "drawImage([[object HTMLVideoElement]],0,0,640,480)",
        "getImageData(224,96,192,288)",
        "clearRect(0,0,640,480)",
        "save()",
        "strokeStyle=rgba(16, 185, 129, 0.7)",
        "lineWidth=2.5",
        "setLineDash([8,6])",
        "beginPath()",
        "moveTo(224,116)",
        "lineTo(224,96)",
        "lineTo(244,96)",
        "moveTo(396,96)",
        "lineTo(416,96)",
        "lineTo(416,116)",
        "moveTo(224,364)",
        "lineTo(224,384)",
        "lineTo(244,384)",
        "moveTo(396,384)",
        "lineTo(416,384)",
        "lineTo(416,364)",
        "stroke()",
        "restore()",
        "save()",
        "strokeStyle=rgba(99, 102, 241, 0.5)",
        "lineWidth=3",
        "beginPath()",
        "moveTo(256,288)",
        "lineTo(384,288)",
        "stroke()",
        "fillStyle=#6366f1",
        "beginPath()",
        "arc(256,288,5,0,6.28)",
        "arc(384,288,5,0,6.28)",
        "fill()",
        "restore()",
      ]
    `);
  });

  it.each([60, 120, 144])("analyses about 8 frames a second on a %i Hz screen", async (hertz) => {
    mediapipe.detectFace.mockReturnValue(noFace);
    mediapipe.detectPose.mockReturnValue(noPose);
    const { rerender } = await openCamera();
    rerender(ui({ isRecording: true }));
    for (let i = 0; i < hertz * 2; i += 1) await raf(1_000 / hertz);
    expect(mediapipe.detectFace.mock.calls.length / 2).toBeGreaterThanOrEqual(7);
    expect(mediapipe.detectFace.mock.calls.length / 2).toBeLessThanOrEqual(8.5);
  });

  it("leaves the main thread half of the time on a device where one analysis takes 200 ms", async () => {
    mediapipe.detectFace.mockImplementation(() => { vi.advanceTimersByTime(200); return noFace; });
    mediapipe.detectPose.mockReturnValue(noPose);
    const { rerender } = await openCamera();
    rerender(ui({ isRecording: true }));
    for (let i = 0; i < 40; i += 1) await raf(50);
    expect(mediapipe.detectFace).toHaveBeenCalledTimes(5); // in 2 seconds: 5 x 200 ms of work
  });

  it("says so when a detector throws, and tries again with the next recording", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = await openCamera();
    rerender(ui({ isRecording: true }));
    mediapipe.detectFace.mockImplementationOnce(() => { throw new Error("gpu lost"); });
    await raf(125);
    expect(log).toHaveBeenCalledWith("MediaPipe tracking failed:", expect.any(Error));
    expect(rafQueue.size).toBe(0);
    expect(screen.getByRole("status")).toHaveTextContent("Camera analysis is unavailable. You can still record your answers.");
    expect(screen.queryByText(/WPM|Analyzing/)).not.toBeInTheDocument();

    rerender(ui());
    await settle();
    expect(onRecordingStop).toHaveBeenCalledTimes(1);
    rerender(ui({ isRecording: true }));
    await analyse(face());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("Analyzing presentation...")).toBeInTheDocument();
  });
});
