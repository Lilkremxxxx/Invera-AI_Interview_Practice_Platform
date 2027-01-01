import { afterEach, describe, expect, it, vi } from "vitest";

import { sessionsApi } from "@/lib/api";
import { uploadAudioAnswer, uploadCameraAnswer } from "@/pages/interview-room/answer-upload";
import { formatCountdown } from "@/pages/interview-room/copy";

describe("formatCountdown", () => {
  it.each([[0, "00:00"], [59, "00:59"], [61, "01:01"], [300, "05:00"]])("formats %i as %s", (seconds, expected) => {
    expect(formatCountdown(seconds)).toBe(expected);
  });
});

describe("answer upload", () => {
  const recording = { sessionId: "s1", questionId: 7, language: "vi" as const, blob: new Blob(["abc"], { type: "audio/mp4" }) };
  const telemetry = { gazeRatio: 1, smileRatio: 0, slouchRatio: 0, handGestures: 2, fidgetRatio: 0 };

  const feedback = { onRetry: vi.fn(), onFailed: vi.fn() };
  const refusal = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

  const captureRequest = () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    return () => {
      const [url, init] = fetchMock.mock.calls[0];
      const fields = Object.fromEntries([...(init.body as FormData).entries()].map(([key, value]) => (
        [key, value instanceof File ? `${value.name} ${value.type} ${value.size}` : value]
      )));
      return { path: String(url).replace(/^.*\/sessions/, "/sessions"), method: init.method, fields };
    };
  };

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the audio of a camera answer with its telemetry", async () => {
    const request = captureRequest();
    await uploadCameraAnswer(recording, telemetry, feedback);
    expect(request()).toEqual({
      path: "/sessions/s1/answer-video",
      method: "POST",
      fields: {
        video: "session-s1-7.mp4 audio/mp4 3", language: "vi", telemetry_data: JSON.stringify(telemetry), question_id: "7",
      },
    });
  });

  it("posts a microphone answer to the transcription endpoint", async () => {
    const request = captureRequest();
    await uploadAudioAnswer(recording, feedback);
    expect(request()).toEqual({
      path: "/sessions/s1/stt",
      method: "POST",
      fields: { audio: "session-s1-7.mp4 audio/mp4 3", language: "vi", question_id: "7" },
    });
  });

  it("sends the recording again after 5 and 15 seconds while the queue is full or the network fails", async () => {
    vi.useFakeTimers();
    const send = vi.spyOn(sessionsApi, "submitVideoAnswer")
      .mockRejectedValueOnce(refusal(503))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ text: "ok" } as never);
    const upload = uploadCameraAnswer(recording, telemetry, feedback);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(14_999);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await upload;
    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[2]).toEqual(send.mock.calls[0]);
    expect(feedback.onRetry).toHaveBeenCalledTimes(2);
    expect(feedback.onFailed).not.toHaveBeenCalled();
  });

  it("gives up after four attempts and reports the last error instead of rejecting", async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const send = vi.spyOn(sessionsApi, "transcribeAnswer").mockRejectedValue(new Error("offline"));
    const upload = uploadAudioAnswer(recording, feedback);
    await vi.advanceTimersByTimeAsync(600_000);
    await expect(upload).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledTimes(4);
    expect(feedback.onFailed).toHaveBeenCalledTimes(1);
    expect(feedback.onFailed).toHaveBeenCalledWith(expect.objectContaining({ message: "offline" }));
    expect(log).toHaveBeenCalledWith("Error uploading answer in background:", expect.any(Error));
  });

  it.each([400, 401, 429])("reports HTTP %i at once, without sending again", async (status) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const send = vi.spyOn(sessionsApi, "submitVideoAnswer").mockRejectedValue(refusal(status));
    await uploadCameraAnswer(recording, telemetry, feedback);
    expect(send).toHaveBeenCalledTimes(1);
    expect(feedback.onRetry).not.toHaveBeenCalled();
    expect(feedback.onFailed).toHaveBeenCalledTimes(1);
  });
});
