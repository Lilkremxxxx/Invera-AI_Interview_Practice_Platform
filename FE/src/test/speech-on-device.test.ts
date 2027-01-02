import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WorkerReply, WorkerRequest } from "@/lib/speech/speech.worker";

class FakeWorker {
  static all: FakeWorker[] = [];
  sent: WorkerRequest[] = [];
  terminate = vi.fn();
  onmessage: (event: { data: WorkerReply }) => void = () => {};
  constructor() { FakeWorker.all.push(this); }
  postMessage(message: WorkerRequest) { this.sent.push(message); }
  reply(data: WorkerReply) { this.onmessage({ data }); }
}

class FakeAudioContext {
  decodeAudioData = async () => ({
    numberOfChannels: 2,
    getChannelData: (channel: number) => new Float32Array([channel, 1]),
  });
}

const recording = { arrayBuffer: async () => new ArrayBuffer(8) } as Blob;

describe("speech recognition on the device", () => {
  let speech: typeof import("@/lib/speech/on-device");

  beforeEach(async () => {
    FakeWorker.all = [];
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("OfflineAudioContext", FakeAudioContext);
    vi.stubGlobal("DecompressionStream", class {});
    vi.stubGlobal("crypto", { subtle: {} });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.resetModules();
    speech = await import("@/lib/speech/on-device");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("waits for the model, mixes the channels and returns the words", async () => {
    const words = speech.recogniseOnDevice(recording, "vi");
    const [worker] = FakeWorker.all;
    await Promise.resolve();
    expect(worker.sent).toEqual([{ language: "vi" }]);

    worker.reply({ type: "ready" });
    await vi.waitFor(() => expect(worker.sent).toHaveLength(2));
    const request = worker.sent[1] as { id: number; samples: Float32Array };
    expect([...request.samples]).toEqual([0.5, 1]);

    worker.reply({ type: "words", id: request.id, text: "xin chào" });
    await expect(words).resolves.toBe("xin chào");
  });

  it("gives up after a failure and does not download the model again", async () => {
    const first = speech.recogniseOnDevice(recording, "vi");
    FakeWorker.all[0].reply({ type: "failed", message: "out of memory" });
    await expect(first).rejects.toThrow("out of memory");
    await expect(speech.recogniseOnDevice(recording, "vi")).rejects.toThrow("off");
    expect(FakeWorker.all).toHaveLength(1);
    expect(FakeWorker.all[0].terminate).toHaveBeenCalled();
  });

  it("gives a download five seconds to end, and the recognition itself more", async () => {
    vi.useFakeTimers();
    const early = expect(speech.recogniseOnDevice(recording, "vi")).rejects.toThrow("still loading");
    await vi.advanceTimersByTimeAsync(5_000);
    await early;

    FakeWorker.all[0].reply({ type: "ready" });
    const slow = expect(speech.recogniseOnDevice(recording, "vi")).rejects.toThrow("too long");
    await vi.advanceTimersByTimeAsync(90_000);
    await slow;
  });

  it("does not download anything for someone who is saving data", async () => {
    vi.stubGlobal("navigator", { connection: { saveData: true } });
    await expect(speech.recogniseOnDevice(recording, "vi")).rejects.toThrow("off");
    expect(FakeWorker.all).toHaveLength(0);
  });
});
