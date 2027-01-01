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
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the audio of a camera answer with its telemetry", async () => {
    const request = captureRequest();
    await uploadCameraAnswer(recording, telemetry);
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
    await uploadAudioAnswer(recording);
    expect(request()).toEqual({
      path: "/sessions/s1/stt",
      method: "POST",
      fields: { audio: "session-s1-7.mp4 audio/mp4 3", language: "vi", question_id: "7" },
    });
  });

  it("logs a failed upload instead of rejecting", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(sessionsApi, "transcribeAnswer").mockRejectedValue(new Error("offline"));
    await expect(uploadAudioAnswer(recording)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith("Error uploading audio answer in background:", expect.any(Error));
  });
});
