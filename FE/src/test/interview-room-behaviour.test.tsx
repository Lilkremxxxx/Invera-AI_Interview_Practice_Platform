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
    submitFollowUp: vi.fn(),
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
      mocks.api.get.mockRejectedValue(new Error("404"));
      await openRoom(null);
      expect(screen.getByText("Session not found")).toBeInTheDocument();
      await click(/create a new session/i);
      expect(screen.getByText("New session page")).toBeInTheDocument();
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
      expect(screen.getByText("Microphone mode")).toBeInTheDocument();
      expect(screen.getByText("Microphone controls")).toBeInTheDocument();
      expect(screen.queryByText(/camera/i)).not.toBeInTheDocument();
      unmount();

      mocks.language.current = "vi";
      await openRoom(buildSession({ language: "vi" }));
      expect(screen.getByText("Chế độ micro")).toBeInTheDocument();
      expect(button(/^ghi âm$/i)).toBeInTheDocument();
      expect(screen.queryByText(/camera|ghi hình/i)).not.toBeInTheDocument();
    });

    it("says nothing is being recorded while idle, and only mentions transcribing while finishing", async () => {
      mocks.api.transcribeAnswer.mockReturnValue(new Promise(() => {}));
      const { container } = await openRoom(buildSession({ questions: [buildSession().questions[0]] }));
      expect(screen.getByText("Not recording")).toBeInTheDocument();
      expect(screen.getByText("Up to 02:00")).toBeInTheDocument();
      expect(screen.queryByText("Transcribing your recording...")).not.toBeInTheDocument();
      expect(container.querySelector(".animate-spin")).toBeNull();

      await click(/^record$/i);
      await click(/^stop$/i);
      expect(screen.getByText("Transcribing your recording...")).toBeInTheDocument();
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
        title: "Recording limit reached, transcribing now.",
        description: "Transcribing your recording...",
      });
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
    });

    it("reports a refused microphone and an unsupported browser", async () => {
      getUserMedia.mockRejectedValueOnce(new Error("denied"));
      await openRoom();
      await click(/^record$/i);
      expect(mocks.toast).toHaveBeenLastCalledWith({
        title: "Unable to access the microphone.", description: "denied", variant: "destructive",
      });
      vi.stubGlobal("MediaRecorder", undefined);
      await click(/^record$/i);
      expect(mocks.toast).toHaveBeenLastCalledWith({
        title: "This browser does not support audio recording.", variant: "destructive",
      });
      expect(button(/^record$/i)).toBeInTheDocument();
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
      await click(/^ghi hình$/i);
      expect(mocks.toast).toHaveBeenLastCalledWith({
        title: "Vui lòng bật camera trước khi ghi hình.", variant: "destructive",
      });
      expect(mocks.webcam.props?.isRecording).toBe(false);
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
    it("force-submits an empty answer after 300 seconds, then polls for the score", async () => {
      await openRoom();
      await flush(299_000);
      expect(mocks.api.submitAnswer).not.toHaveBeenCalled();
      await flush(1_000);
      expect(mocks.api.submitAnswer).toHaveBeenCalledTimes(1);
      expect(mocks.api.submitAnswer).toHaveBeenCalledWith("s1", {
        question_id: 1,
        answer_text: "",
        output_language: "en",
        question_started_at: NOW.toISOString(),
      });
      expect(screen.getByText("Time limit exceeded (5m)")).toBeInTheDocument();
      expect(screen.queryByText(/Time left/)).not.toBeInTheDocument();
      expect(calls()).toEqual(["get", "submitAnswer", "get"]);
      await flush(2_000);
      expect(calls()).toEqual(["get", "submitAnswer", "get", "get"]);

      await click(/next question/i);
      expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
      expect(screen.queryByText("Time limit exceeded (5m)")).not.toBeInTheDocument();
      await flush(10_000);
      expect(mocks.api.get).toHaveBeenCalledTimes(3);
    });

    it("waits two seconds after each response before polling again", async () => {
      await openRoom();
      mocks.api.get.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(buildSession()), 100)),
      );
      await flush(300_000);
      mocks.api.get.mockClear();
      await flush(10_500, 100); // a poll every 2.1 s: the response takes 100 ms
      expect(mocks.api.get).toHaveBeenCalledTimes(5);
    });

    it("gives a follow-up its own 300 seconds and then submits it empty", async () => {
      await openRoom();
      const answered = { id: "a1", question_id: 1, feedback: "Good", follow_up_question_text: "Why?" };
      mocks.api.get.mockResolvedValue(buildSession({ answers: [answered] }));
      mocks.api.submitFollowUp.mockResolvedValue({ ...answered, follow_up_answer_text: "-" });
      await flush(300_000);
      expect(screen.getByText("Time left 05:00")).toBeInTheDocument();
      await flush(299_000);
      expect(mocks.api.submitFollowUp).not.toHaveBeenCalled();
      await flush(1_000);
      expect(mocks.api.submitFollowUp).toHaveBeenCalledTimes(1);
      expect(mocks.api.submitFollowUp).toHaveBeenCalledWith("s1", "a1", {
        answer_text: "",
        output_language: "en",
        question_started_at: new Date(NOW.getTime() + 300_000).toISOString(),
      });
      const polls = mocks.api.get.mock.calls.length;
      await flush(10_000);
      expect(mocks.api.get).toHaveBeenCalledTimes(polls);
      expect(screen.queryByText(/Time left/)).not.toBeInTheDocument();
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

    it("does not post an empty answer over the last recording while the session is completing", async () => {
      mocks.api.submitVideoAnswer.mockReturnValue(new Promise(() => {}));
      await openRoom(buildSession({ mode: "camera", questions: [buildSession().questions[0]] }));
      await act(async () => mocks.webcam.props!.onRecordingStop(new Blob(["video"]), TELEMETRY));
      await flush(305_000);
      expect(calls()).toEqual(["get", "submitVideoAnswer"]);
    });

    it("ignores the reply to a timed-out answer once the next question is open", async () => {
      let reply!: (answer: unknown) => void;
      mocks.api.submitAnswer.mockReturnValue(new Promise((resolve) => { reply = resolve; }));
      await openRoom();
      await flush(300_000);
      await click(/next question/i);
      await act(async () => reply({ id: "a1", question_id: 1, feedback: "PENDING" }));
      await flush(1_000);
      expect(screen.getByText("Time left 04:59")).toBeInTheDocument();
      expect(calls()).toEqual(["get", "submitAnswer"]);
    });

    it("reports a failed force-submit once and disables recording", async () => {
      mocks.api.submitAnswer.mockRejectedValue(new Error("offline"));
      await openRoom();
      await flush(305_000);
      expect(mocks.api.submitAnswer).toHaveBeenCalledTimes(1);
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Unable to submit answer", description: "offline", variant: "destructive",
      });
      expect(screen.getByText("Time left 00:00")).toBeInTheDocument();
      expect(button(/^record$/i)).toBeDisabled();
    });

    it("does not run the timer for a session that is not in progress", async () => {
      await openRoom(buildSession({ status: "COMPLETED" }));
      await flush(400_000);
      expect(screen.queryByText(/Time left/)).not.toBeInTheDocument();
      expect(calls()).toEqual(["get"]);
    });
  });

  describe("ending the session", () => {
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
