import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import InterviewRoom from "../pages/InterviewRoom";

// Characterisation tests: they pin what the room does today, including the parts that look odd.

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  language: { current: "en" },
  api: {
    get: vi.fn(),
    submitAnswer: vi.fn(),
    transcribeAnswer: vi.fn(),
    submitVideoAnswer: vi.fn(),
    complete: vi.fn(),
  },
  webcam: { props: null as null | Record<string, any> },
}));

vi.mock("../hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("../contexts/LanguageContext", () => ({ useLanguage: () => ({ language: mocks.language.current }) }));
vi.mock("../components/interview/WebcamTelemetry", () => ({
  WebcamTelemetry: (props: Record<string, any>) => {
    mocks.webcam.props = props;
    return <div>Camera mock</div>;
  },
}));
vi.mock("../lib/api", () => ({
  getLocalizedQuestionCategory: (question: { category: string }) => question.category,
  getLocalizedQuestionText: (question: { text: string }) => question.text,
  sessionsApi: mocks.api,
}));

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  static isTypeSupported = vi.fn((_type: string) => true);
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => {
    this.ondataavailable?.({ data: new Blob(["audio"]) });
    this.onstop?.();
  });
  constructor(public stream: MediaStream, public options?: MediaRecorderOptions) {
    FakeMediaRecorder.instances.push(this);
  }
  get mimeType() { return this.options ? `${this.options.mimeType};codecs=opus` : ""; }
}

const NOW = new Date("2026-05-05T00:00:00.000Z");
const TELEMETRY = { gazeRatio: 0.8, smileRatio: 0.2, slouchRatio: 0.1, handGestures: 1, fidgetRatio: 0.05 };

const buildSession = (overrides: Record<string, unknown> = {}) => ({
  id: "s1",
  role: "frontend",
  level: "junior",
  mode: "audio",
  language: "en",
  status: "IN_PROGRESS",
  questions: [
    { id: 1, text: "First question", category: "A", difficulty: "medium" },
    { id: 2, text: "Second question", category: "B", difficulty: "easy" },
  ],
  answers: [],
  ...overrides,
});

// React only re-renders when act() exits, so time has to move in steps no longer than the room's own intervals.
const flush = async (ms = 0, step = 1_000) => {
  for (let left = ms; left >= 0; left -= step) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(left, step)); });
    if (left <= step) break;
  }
};
const button = (name: RegExp) => screen.getByRole("button", { name });
const click = async (name: RegExp) => {
  fireEvent.click(button(name));
  await flush();
};
const calls = () =>
  Object.entries(mocks.api)
    .flatMap(([name, fn]) => fn.mock.invocationCallOrder.map((order) => ({ name, order })))
    .sort((a, b) => a.order - b.order)
    .map(({ name }) => name);

const openRoom = async (session: ReturnType<typeof buildSession> | null = buildSession()) => {
  if (session) mocks.api.get.mockResolvedValue(session);
  const view = render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={["/app/interview/s1"]}>
      <Routes>
        <Route path="/app/interview/:id" element={<InterviewRoom />} />
        <Route path="/app/sessions" element={<div>Sessions list</div>} />
        <Route path="/app/new" element={<div>New session page</div>} />
      </Routes>
    </MemoryRouter>,
  );
  await flush();
  return view;
};

const liveStream = () => {
  const tracks = [{ stop: vi.fn(), readyState: "live" }];
  return { tracks, getTracks: () => tracks, getVideoTracks: () => tracks } as unknown as MediaStream & {
    tracks: typeof tracks;
  };
};

describe("InterviewRoom behaviour", () => {
  let getUserMedia: ReturnType<typeof vi.fn>;
  let micStream: ReturnType<typeof liveStream>;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    Object.values(mocks.api).forEach((fn) => fn.mockReset());
    mocks.toast.mockReset();
    mocks.language.current = "en";
    mocks.webcam.props = null;
    mocks.api.transcribeAnswer.mockResolvedValue({ text: "ok" });
    mocks.api.submitVideoAnswer.mockResolvedValue({ text: "ok" });
    mocks.api.submitAnswer.mockResolvedValue({ id: "a1", question_id: 1, feedback: "PENDING" });
    mocks.api.complete.mockResolvedValue({});
    sessionStorage.clear();
    FakeMediaRecorder.instances = [];
    FakeMediaRecorder.isTypeSupported.mockReturnValue(true);
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    micStream = liveStream();
    getUserMedia = vi.fn().mockResolvedValue(micStream);
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("loading", () => {
    it("uses the session cached by NewSession without calling the API", async () => {
      sessionStorage.setItem("session_s1", JSON.stringify(buildSession()));
      await openRoom(null);
      expect(screen.getByText(/First question/)).toBeInTheDocument();
      expect(mocks.api.get).not.toHaveBeenCalled();
    });

    it("falls back to the API when the cached session is not valid JSON", async () => {
      sessionStorage.setItem("session_s1", "{broken");
      await openRoom();
      expect(mocks.api.get).toHaveBeenCalledTimes(1);
      expect(mocks.api.get).toHaveBeenCalledWith("s1");
    });

    it("shows the not-found screen when the API fails", async () => {
      mocks.api.get.mockRejectedValue(Object.assign(new Error("404"), { status: 404 }));
      await openRoom(null);
      expect(screen.getByText("Session not found")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("link", { name: /create a new session/i }));
      await flush();
      expect(screen.getByText("New session page")).toBeInTheDocument();
    });

    it("says what it is waiting for, and after a network error loads again on request", async () => {
      mocks.api.get.mockRejectedValueOnce(new Error("offline"));
      await openRoom(null);
      expect(screen.getByRole("alert")).toHaveTextContent("The interview did not load");
      expect(screen.queryByText("Session not found")).not.toBeInTheDocument();

      let reply!: (session: unknown) => void;
      mocks.api.get.mockReturnValue(new Promise((resolve) => { reply = resolve; }));
      await click(/try again/i);
      expect(screen.getByRole("status")).toHaveTextContent("Preparing your questions");
      await act(async () => reply(buildSession()));
      expect(screen.getByText(/First question/)).toBeInTheDocument();
    });
  });

  describe("leave guard", () => {
    it("re-pushes the history entry and warns on back, and blocks unload until unmounted", async () => {
      const pushState = vi.spyOn(window.history, "pushState");
      const { unmount } = await openRoom();
      expect(pushState).toHaveBeenCalledTimes(1);

      fireEvent.popState(window);
      expect(pushState).toHaveBeenCalledTimes(2);
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Session must be ended",
        description: "You cannot go back. Please complete the interview or click End.",
        variant: "destructive",
      });

      const blocked = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(blocked);
      expect(blocked.defaultPrevented).toBe(true);

      unmount();
      const allowed = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(allowed);
      fireEvent.popState(window);
      expect(allowed.defaultPrevented).toBe(false);
      expect(pushState).toHaveBeenCalledTimes(2);
    });
  });

  describe("microphone capture", () => {
    it("records audio, uploads it for the question it started on and advances", async () => {
      await openRoom();
      expect(screen.getByText("Time left 05:00")).toBeInTheDocument();
      await flush(10_000);
      expect(screen.getByText("Time left 04:50")).toBeInTheDocument();

      await click(/^record$/i);
      expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
      const [recorder] = FakeMediaRecorder.instances;
      expect(recorder.options).toEqual({ mimeType: "audio/webm" });
      expect(recorder.start).toHaveBeenCalledWith(1250);
      expect(screen.getByText("Auto-stop in 02:00")).toBeInTheDocument();
      await flush(3_000);
      expect(screen.getByText("Auto-stop in 01:57")).toBeInTheDocument();

      await click(/^stop$/i);
      expect(mocks.api.transcribeAnswer).toHaveBeenCalledTimes(1);
      const [sessionId, file, language, questionId] = mocks.api.transcribeAnswer.mock.calls[0];
      expect([sessionId, file.name, file.type, file.size, language, questionId]).toEqual([
        "s1", "session-s1-1.webm", "audio/webm", 5, "en", 1,
      ]);
      expect(micStream.tracks[0].stop).toHaveBeenCalled();
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
      expect(screen.getByText("Time left 05:00")).toBeInTheDocument();
      expect(calls()).toEqual(["get", "transcribeAnswer"]);
    });

    it("calls the microphone a microphone", async () => {
      const { unmount } = await openRoom();
      expect(screen.queryByText(/camera/i)).not.toBeInTheDocument();
      getUserMedia.mockReturnValueOnce(new Promise(() => {}));
      await click(/^record$/i);
      expect(screen.getByText("Opening the microphone")).toBeInTheDocument();
      expect(screen.queryByText(/camera/i)).not.toBeInTheDocument();
      unmount();

      mocks.language.current = "vi";
      await openRoom(buildSession({ language: "vi" }));
      expect(button(/^ghi âm$/i)).toBeInTheDocument();
      expect(screen.queryByText(/camera|ghi hình/i)).not.toBeInTheDocument();
    });

    it("says nothing is being recorded while idle, and only mentions sending while finishing", async () => {
      mocks.api.transcribeAnswer.mockReturnValue(new Promise(() => {}));
      const { container } = await openRoom(buildSession({ questions: [buildSession().questions[0]] }));
      expect(screen.getByText("Not recording")).toBeInTheDocument();
      expect(screen.getByText("Up to 02:00")).toBeInTheDocument();
      expect(screen.queryByText("Sending your answer")).not.toBeInTheDocument();
      expect(container.querySelector(".animate-spin")).toBeNull();

      await click(/^record$/i);
      await click(/^stop$/i);
      expect(screen.getByText("Sending your answer")).toBeInTheDocument();
      expect(button(/^record$/i)).toBeDisabled();
    });

    it("records mp4 where webm is unsupported, and leaves the type to the browser if neither is", async () => {
      FakeMediaRecorder.isTypeSupported.mockImplementation((type) => type === "audio/mp4");
      await openRoom();
      await click(/^record$/i);
      expect(FakeMediaRecorder.instances[0].options).toEqual({ mimeType: "audio/mp4" });
      await click(/^stop$/i);
      const file = mocks.api.transcribeAnswer.mock.calls[0][1];
      expect([file.name, file.type]).toEqual(["session-s1-1.mp4", "audio/mp4"]);

      FakeMediaRecorder.isTypeSupported.mockReturnValue(false);
      await click(/^record$/i);
      expect(FakeMediaRecorder.instances[1].options).toBeUndefined();
      await click(/^stop$/i);
      const unnamed = mocks.api.transcribeAnswer.mock.calls[1][1];
      expect([unnamed.name, unnamed.type]).toEqual(["session-s1-2.webm", "audio/webm"]);
    });

    it("stops by itself after 120 seconds", async () => {
      await openRoom();
      await click(/^record$/i);
      await flush(119_000);
      expect(mocks.api.transcribeAnswer).not.toHaveBeenCalled();
      await flush(1_000);
      expect(mocks.api.transcribeAnswer).toHaveBeenCalledTimes(1);
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "The recording stopped after 2 minutes.",
        description: "Your answer is being sent.",
      });
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
    });

    it("reports a refused microphone and an unsupported browser", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      getUserMedia.mockRejectedValueOnce(new Error("denied"));
      await openRoom();
      await click(/^record$/i);
      expect(screen.getByRole("status")).toHaveTextContent("Unable to access the microphone.");
      getUserMedia.mockRejectedValueOnce(Object.assign(new Error("denied"), { name: "NotAllowedError" }));
      await click(/^record$/i);
      expect(screen.getByRole("status")).toHaveTextContent("Your browser is blocking the microphone");
      expect(screen.getAllByRole("listitem")).toHaveLength(3);
      vi.stubGlobal("MediaRecorder", undefined);
      await click(/^record$/i);
      expect(screen.getByRole("status")).toHaveTextContent("This browser does not support audio recording.");
      expect(button(/^record$/i)).toBeInTheDocument();
    });

    it("starts once however often Record is pressed, and keeps the focus on the button", async () => {
      let grant!: (stream: unknown) => void;
      getUserMedia.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
      await openRoom();
      button(/^record$/i).focus();
      await click(/^record$/i);
      await click(/^record$/i);
      await act(async () => grant(micStream));
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(FakeMediaRecorder.instances).toHaveLength(1);
      expect(button(/^stop$/i)).toBeEnabled();
    });

    it("releases a microphone that is granted after the room was left", async () => {
      let grant!: (stream: unknown) => void;
      getUserMedia.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
      const { unmount } = await openRoom();
      await click(/^record$/i);
      unmount();
      await act(async () => grant(micStream));
      expect(micStream.tracks[0].stop).toHaveBeenCalled();
      expect(FakeMediaRecorder.instances).toHaveLength(0);
    });

    it("completes the last question only after the audio upload", async () => {
      let finishUpload!: () => void;
      mocks.api.transcribeAnswer.mockReturnValue(new Promise<void>((resolve) => { finishUpload = resolve; }));
      sessionStorage.setItem("session_s1", JSON.stringify(buildSession({ questions: [buildSession().questions[0]] })));
      await openRoom(null);
      await click(/^record$/i);
      await click(/^stop$/i);
      expect(calls()).toEqual(["transcribeAnswer"]);
      await act(async () => finishUpload());
      await flush();
      expect(calls()).toEqual(["transcribeAnswer", "complete"]);
      expect(mocks.api.complete).toHaveBeenCalledWith("s1", { generateReport: true });
      expect(sessionStorage.getItem("session_s1")).toBeNull();
      expect(screen.getByText("Sessions list")).toBeInTheDocument();
    });

    it("releases the microphone when the room unmounts", async () => {
      const { unmount } = await openRoom();
      await click(/^record$/i);
      unmount();
      expect(micStream.tracks[0].stop).toHaveBeenCalled();
    });
  });

  describe("camera capture", () => {
    it("refuses to record until the webcam reports a live stream", async () => {
      mocks.language.current = "vi";
      await openRoom(buildSession({ mode: "camera", language: "vi" }));
      await click(/^ghi âm$/i);
      expect(mocks.toast).toHaveBeenLastCalledWith({
        title: "Vui lòng bật camera trước khi ghi âm.", variant: "destructive",
      });
      expect(mocks.webcam.props?.isRecording).toBe(false);
    });

    it("waits for the camera, and offers to turn it on when it is off or blocked", async () => {
      await openRoom(buildSession({ mode: "camera" }));
      const startCamera = vi.fn();
      const report = (status: string) => act(async () => mocks.webcam.props!.onStatusChange(status, startCamera));

      await report("loading");
      expect(screen.getByRole("status")).toHaveTextContent("Getting the camera ready");
      await click(/^record$/i);
      expect(mocks.toast).not.toHaveBeenCalled();

      await report("blocked");
      expect(screen.getByRole("status")).toHaveTextContent("Your browser is blocking the camera or microphone");
      expect(screen.queryByRole("button", { name: /^record$/i })).not.toBeInTheDocument();
      await click(/turn on camera/i);
      expect(startCamera).toHaveBeenCalledTimes(1);

      await report("ready");
      expect(button(/^record$/i)).toBeEnabled();
      expect(screen.getByText(/Only your voice is recorded/)).toBeInTheDocument();
    });

    it("keeps a lost answer on screen, and drops one that arrived after all", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const questions = [1, 2, 3, 4].map((id) => ({ id, text: `Question text ${id}`, category: "A", difficulty: "easy" }));
      await openRoom(buildSession({ mode: "camera", questions }));
      const record = (blob = new Blob(["audio"])) => act(async () => mocks.webcam.props!.onRecordingStop(blob, TELEMETRY));

      mocks.api.submitVideoAnswer.mockRejectedValueOnce(Object.assign(new Error("Too many"), { status: 429 }));
      await record();
      await flush();
      expect(screen.getByText("Question 1: answer not saved")).toBeInTheDocument();

      await record(new Blob([]));
      expect(screen.getByText("Question 2: answer not saved")).toBeInTheDocument();

      mocks.api.submitVideoAnswer.mockRejectedValueOnce(new Error("offline"));
      await record();
      await flush();
      expect(screen.getByText(/^Question 3: answer not sent yet/)).toBeInTheDocument();
      await flush(5_000);
      expect(screen.queryByText(/^Question 3:/)).not.toBeInTheDocument();
      expect(screen.getByText("Question 1: answer not saved")).toBeInTheDocument();
    });

    it("drives the webcam, uploads the recording, advances and keeps the camera for the next question", async () => {
      await openRoom(buildSession({ mode: "camera" }));
      const stream = liveStream();
      act(() => mocks.webcam.props!.onCameraReady(stream));
      await click(/^record$/i);
      expect(mocks.webcam.props).toMatchObject({ isRecording: true, language: "en", answerText: "" });
      const { onRecordingStart, onRecordingStop } = mocks.webcam.props!;
      onRecordingStart(stream);

      await click(/^stop$/i);
      expect(mocks.webcam.props?.isRecording).toBe(false);

      await act(async () => onRecordingStop(new Blob(["audio"], { type: "audio/webm" }), TELEMETRY));
      const [sessionId, file, telemetry, language, questionId] = mocks.api.submitVideoAnswer.mock.calls[0];
      expect([sessionId, file.name, file.type, file.size, telemetry, language, questionId]).toEqual([
        "s1", "session-s1-1.webm", "audio/webm", 5, TELEMETRY, "en", 1,
      ]);
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
      expect(getUserMedia).not.toHaveBeenCalled();

      expect(stream.tracks[0].stop).not.toHaveBeenCalled();
      await click(/^record$/i);
      expect(mocks.webcam.props?.isRecording).toBe(true);
      expect(mocks.toast).not.toHaveBeenCalled();
    });

    it("sends an answer that was not analysed without camera numbers", async () => {
      await openRoom(buildSession({ mode: "camera" }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["audio"]), TELEMETRY, true));
      expect(calls()).toEqual(["get", "transcribeAnswer"]);
      expect(mocks.api.transcribeAnswer.mock.calls[0].slice(2)).toEqual(["en", 1]);
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
    });

    it("advances without uploading when the recording is empty", async () => {
      await openRoom(buildSession({ mode: "camera" }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob([]), TELEMETRY));
      expect(mocks.api.submitVideoAnswer).not.toHaveBeenCalled();
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
    });

    it("waits for every upload still running, not only the last one", async () => {
      let finishFirst!: () => void;
      mocks.api.submitVideoAnswer.mockReturnValueOnce(new Promise<void>((resolve) => { finishFirst = resolve; }));
      await openRoom(buildSession({ mode: "camera" }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["one"]), TELEMETRY));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["two"]), TELEMETRY));
      await flush();
      expect(calls()).toEqual(["get", "submitVideoAnswer", "submitVideoAnswer"]);
      await act(async () => finishFirst());
      await flush();
      expect(calls().at(-1)).toBe("complete");
    });

    it("names the question whose upload is refused, sends it again and only then completes", async () => {
      mocks.api.submitVideoAnswer.mockRejectedValueOnce(Object.assign(new Error("Queue full"), { status: 503 }));
      await openRoom(buildSession({ mode: "camera" }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["one"]), TELEMETRY));
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Question 1: answer not sent yet",
        description: "Sending it again automatically. Please keep this page open.",
      });
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["two"]), TELEMETRY));
      await flush(4_000);
      expect(mocks.api.complete).not.toHaveBeenCalled();
      await flush(1_000);
      expect(calls()).toEqual(["get", "submitVideoAnswer", "submitVideoAnswer", "submitVideoAnswer", "complete"]);
      expect(mocks.api.submitVideoAnswer.mock.calls[2][4]).toBe(1);
      expect(mocks.toast).toHaveBeenCalledTimes(1);
    });

    it("says so and still completes the session when the last upload is refused for good", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      mocks.api.submitVideoAnswer.mockRejectedValue(Object.assign(new Error("Too many"), { status: 429 }));
      await openRoom(buildSession({ mode: "camera", questions: [buildSession().questions[0]] }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["video"]), TELEMETRY));
      await flush();
      expect(log).toHaveBeenCalledWith("Error uploading answer in background:", expect.any(Error));
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Question 1: answer not saved", description: "Too many", variant: "destructive",
      });
      expect(calls()).toEqual(["get", "submitVideoAnswer", "complete"]);
    });
  });

  describe("question time limit", () => {
    it("says that time is up after 300 seconds and sends nothing: the backend refuses an answer that late", async () => {
      await openRoom();
      await flush(299_000, 10_000);
      expect(screen.queryByText("Time is up (5 minutes)")).not.toBeInTheDocument();
      await flush(5_000);
      expect(screen.getByText("Time is up (5 minutes)")).toBeInTheDocument();
      expect(screen.getByText("Time left 00:00")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^record$/i })).not.toBeInTheDocument();
      expect(calls()).toEqual(["get"]);
      expect(mocks.toast).not.toHaveBeenCalled();

      await click(/next question/i);
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
      expect(screen.getByText("Time left 05:00")).toBeInTheDocument();
      expect(screen.queryByText("Time is up (5 minutes)")).not.toBeInTheDocument();
      await flush(300_000, 10_000);
      await click(/finish session/i);
      expect(calls()).toEqual(["get", "complete"]);
    });

    it("sends only the recording when time runs out while recording, and times the next question", async () => {
      await openRoom();
      await flush(250_000);
      await click(/^record$/i);
      await flush(50_000);
      expect(calls()).toEqual(["get", "transcribeAnswer"]);
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
      expect(screen.getByText("Time left 05:00")).toBeInTheDocument();
    });

    it("does not run out of time while the session is completing", async () => {
      mocks.api.submitVideoAnswer.mockReturnValue(new Promise(() => {}));
      await openRoom(buildSession({ mode: "camera", questions: [buildSession().questions[0]] }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["video"]), TELEMETRY));
      await flush(305_000);
      expect(calls()).toEqual(["get", "submitVideoAnswer"]);
      expect(screen.getByRole("status")).toHaveTextContent("Sending your answer");
    });

    it("does not run the timer for a session that is not in progress", async () => {
      await openRoom(buildSession({ status: "COMPLETED" }));
      await flush(400_000);
      expect(screen.queryByText(/Time left/)).not.toBeInTheDocument();
      expect(calls()).toEqual(["get"]);
    });
  });

  describe("question audio", () => {
    class FakeAudio {
      static instances: FakeAudio[] = [];
      /** What play() does: a 404 rejects it. */
      static play = async () => {};
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn(() => FakeAudio.play());
      pause = vi.fn();
      constructor(public src: string) { FakeAudio.instances.push(this); }
    }
    class FakeUtterance {
      voice: unknown; lang = "";
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      constructor(public text: string) {}
    }
    const speech = { getVoices: vi.fn(), speak: vi.fn(), cancel: vi.fn() };
    const voice = (name: string, lang: string, localService = true) => ({ name, lang, localService });
    const orb = () => document.querySelector(".orb-face")!.getAttribute("data-state");
    const spoken = (index = 0) => speech.speak.mock.calls[index][0] as FakeUtterance;
    const listen = /listen to the question/i;
    const stopReading = /stop reading/i;

    beforeEach(() => {
      FakeAudio.instances = [];
      FakeAudio.play = async () => {};
      Object.values(speech).forEach((fn) => fn.mockReset());
      speech.getVoices.mockReturnValue([]);
      vi.stubGlobal("Audio", FakeAudio);
      vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
      vi.stubGlobal("speechSynthesis", speech);
    });
    const withoutClip = () => { FakeAudio.play = async () => { throw new DOMException("404", "NotSupportedError"); }; };

    it("plays the clip only on request, shows the orb speaking, and stops on request or at the end", async () => {
      await openRoom();
      await flush(10_000);
      expect(FakeAudio.instances).toHaveLength(0);

      await click(listen);
      const [audio] = FakeAudio.instances;
      expect(audio.src).toBe("/api/sessions/s1/questions/1/audio");
      expect(orb()).toBe("speaking");
      await click(stopReading);
      expect(audio.pause).toHaveBeenCalledTimes(1);
      expect(orb()).toBe("idle");

      await click(listen);
      act(() => FakeAudio.instances[1].onended!());
      expect(orb()).toBe("idle");
      expect(button(listen)).toBeEnabled();
      expect(speech.speak).not.toHaveBeenCalled();
    });

    it("is silent before the microphone opens, and stays off while recording", async () => {
      await openRoom();
      await click(listen);
      const [audio] = FakeAudio.instances;
      getUserMedia.mockImplementation(async () => {
        expect(audio.pause).toHaveBeenCalledTimes(1);
        return micStream;
      });
      await click(/^record$/i);
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(orb()).toBe("listening");
      expect(button(listen)).toBeDisabled();
    });

    it("does not start late: a clip that loads after Record, the next question or leaving stays silent", async () => {
      let loaded!: () => void;
      FakeAudio.play = () => new Promise<void>((resolve) => { loaded = resolve; });
      const { unmount } = await openRoom();
      await click(listen);
      expect(orb()).toBe("idle");
      await click(/^record$/i);
      await act(async () => loaded());
      expect(orb()).toBe("listening");

      await click(/^stop$/i);
      await click(listen);
      expect(FakeAudio.instances[1].src).toBe("/api/sessions/s1/questions/2/audio");
      unmount();
      expect(FakeAudio.instances[1].pause).toHaveBeenCalledTimes(1);
    });

    it("stops when the next question opens", async () => {
      await openRoom();
      await flush(300_000, 10_000);
      await click(listen);
      await click(/next question/i);
      expect(FakeAudio.instances[0].pause).toHaveBeenCalledTimes(1);
      expect(orb()).toBe("idle");
    });

    it("reads the question with a voice of the device when there is no clip, in the language of the session", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      withoutClip();
      const local = voice("local", "vi_VN");
      speech.getVoices.mockReturnValue([voice("english", "en-US"), voice("remote", "vi-VN", false), local]);
      await openRoom(buildSession({ language: "vi" }));
      await click(listen);
      expect(spoken()).toMatchObject({ text: "First question", voice: local });
      expect(orb()).toBe("idle");
      act(() => spoken().onstart!());
      expect(orb()).toBe("speaking");
      act(() => spoken().onend!());
      expect(orb()).toBe("idle");

      await click(listen); // known to have no clip, so it speaks at once: Safari wants that inside the click
      expect(FakeAudio.instances).toHaveLength(1);
      expect(speech.speak).toHaveBeenCalledTimes(2);
      speech.cancel.mockClear();
      await click(/^record$/i);
      expect(speech.cancel).toHaveBeenCalled();
      expect(log).not.toHaveBeenCalled();
    });

    it("says so when there is neither a clip nor a voice, and allows another try", async () => {
      withoutClip();
      speech.getVoices.mockReturnValue([voice("remote", "en-US", false), voice("vietnamese", "vi-VN")]);
      await openRoom();
      await click(listen);
      expect(speech.speak).not.toHaveBeenCalled();
      expect(screen.getByText("This question cannot be read aloud in this browser.")).toBeInTheDocument();

      FakeAudio.play = async () => {};
      await click(listen);
      expect(orb()).toBe("speaking");
      expect(screen.queryByText(/cannot be read aloud/)).not.toBeInTheDocument();
    });

    it("does not need speech synthesis to exist", async () => {
      vi.stubGlobal("speechSynthesis", undefined);
      withoutClip();
      await openRoom();
      await click(listen);
      expect(screen.getByText("This question cannot be read aloud in this browser.")).toBeInTheDocument();
      await click(/^record$/i);
      expect(orb()).toBe("listening");
    });
  });

  describe("focus and announcements", () => {
    it("moves the focus to the new question, but not when the room opens", async () => {
      await openRoom();
      expect(document.body).toHaveFocus();
      await click(/^record$/i);
      await click(/^stop$/i);
      const heading = screen.getByRole("heading", { level: 1 });
      expect(heading).toHaveTextContent("Second question");
      expect(heading).toHaveFocus();
    });

    it("gives the focus back to End when the user stays", async () => {
      await openRoom();
      await click(/^end$/i);
      await click(/^stay$/i);
      expect(button(/^end$/i)).toHaveFocus();
    });

    it("moves the focus to the button that turns the camera on again once it is off", async () => {
      await openRoom(buildSession({ mode: "camera" }));
      const report = (status: string) => act(async () => mocks.webcam.props!.onStatusChange(status, vi.fn()));
      await report("ready");
      expect(document.body).toHaveFocus();
      await report("off");
      expect(button(/turn on camera/i)).toHaveFocus();
      await report("opening");
      await report("ready");
      expect(button(/^record$/i)).toHaveFocus();
    });

    it("announces phases and the last minute once, never the countdown", async () => {
      await openRoom();
      const spoken: string[] = [];
      const status = screen.getByRole("status");
      const observer = new MutationObserver(() => spoken.push(status.textContent!));
      observer.observe(status, { subtree: true, childList: true, characterData: true });
      await flush(230_000, 10_000);
      expect(spoken).toEqual([]);
      await flush(20_000);
      expect(spoken).toHaveLength(1);
      expect(spoken[0]).toContain("Less than 1 minute left for this question.");
      await click(/^record$/i);
      spoken.length = 0;
      await flush(20_000);
      expect(spoken).toEqual([]);
      expect(status).toHaveTextContent("Recording your answer");
      expect(status).not.toHaveTextContent(/\d\d:\d\d/);
      observer.disconnect();
    });
  });

  describe("ending the session", () => {
    const oneQuestion = { questions: [buildSession().questions[0]] };
    /** Like a real recorder: it hands the recording over a moment after stop(). */
    const stopLater = (ms: number) => {
      const [recorder] = FakeMediaRecorder.instances;
      const report = recorder.stop.getMockImplementation()!;
      recorder.stop.mockImplementation(() => { setTimeout(report, ms); });
    };
    const asksBeforeClosing = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it("says that the answer being recorded is sent first", async () => {
      await openRoom();
      await click(/^end$/i);
      expect(screen.queryByText(/still recording/)).not.toBeInTheDocument();
      await click(/^stay$/i);
      await click(/^record$/i);
      await click(/^end$/i);
      expect(screen.getByText(/You are still recording. What you have said so far is sent before the session ends/)).toBeInTheDocument();
    });

    it("sends what the microphone is recording and completes once, after it has arrived", async () => {
      let finishUpload!: () => void;
      mocks.api.transcribeAnswer.mockReturnValue(new Promise<void>((resolve) => { finishUpload = resolve; }));
      await openRoom(buildSession(oneQuestion));
      await click(/^record$/i);
      stopLater(50);
      await click(/^end$/i);
      await click(/^end session$/i);
      await flush(50);
      expect(screen.getByText("Sessions list")).toBeInTheDocument();
      expect(calls()).toEqual(["get", "transcribeAnswer"]);
      expect(asksBeforeClosing()).toBe(true);

      await act(async () => finishUpload());
      await flush();
      expect(calls()).toEqual(["get", "transcribeAnswer", "complete"]);
      expect(mocks.api.complete).toHaveBeenCalledWith("s1", { generateReport: false });
      expect(asksBeforeClosing()).toBe(false);
    });

    it("sends what the camera is recording before it completes", async () => {
      await openRoom(buildSession({ mode: "camera", ...oneQuestion }));
      act(() => mocks.webcam.props!.onCameraReady(liveStream()));
      await click(/^record$/i);
      await click(/^end$/i);
      await click(/^end session$/i);
      expect(mocks.webcam.props?.isRecording).toBe(false);
      expect(calls()).toEqual(["get"]);
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["video"]), TELEMETRY));
      await flush();
      expect(calls()).toEqual(["get", "submitVideoAnswer", "complete"]);
      expect(screen.getByText("Sessions list")).toBeInTheDocument();
    });

    it("still ends when the recorder never hands its recording over", async () => {
      await openRoom();
      await click(/^record$/i);
      FakeMediaRecorder.instances[0].stop.mockImplementation(() => {});
      await click(/^end$/i);
      await click(/^end session$/i);
      await flush(2_000);
      expect(screen.getByText("Sessions list")).toBeInTheDocument();
      expect(calls()).toEqual(["get", "complete"]);
    });

    it("leaves at once and completes without a report after the pending upload", async () => {
      let finishUpload!: () => void;
      mocks.api.submitVideoAnswer.mockReturnValue(new Promise<void>((resolve) => { finishUpload = resolve; }));
      sessionStorage.setItem("session_s1", JSON.stringify(buildSession({ mode: "camera" })));
      await openRoom(null);
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["video"]), TELEMETRY));
      await click(/^end$/i);
      await click(/^end session$/i);
      expect(screen.getByText("Sessions list")).toBeInTheDocument();
      expect(mocks.api.complete).not.toHaveBeenCalled();
      expect(sessionStorage.getItem("session_s1")).not.toBeNull();
      await act(async () => finishUpload());
      await flush();
      expect(mocks.api.complete).toHaveBeenCalledWith("s1", { generateReport: false });
      expect(sessionStorage.getItem("session_s1")).toBeNull();
    });

    it("warns and still leaves when completing the last question fails", async () => {
      mocks.api.complete.mockRejectedValue(new Error("500"));
      await openRoom(buildSession({ mode: "camera", questions: [buildSession().questions[0]] }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob([]), TELEMETRY));
      await flush();
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Unable to submit answer", description: "Unable to complete the session.", variant: "destructive",
      });
      expect(screen.getByText("Sessions list")).toBeInTheDocument();
    });
  });
});
