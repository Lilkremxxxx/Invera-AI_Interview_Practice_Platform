import { describe, expect, it } from "vitest";

import {
  coachingMessageFor,
  countFillerWords,
  countWords,
  liveConfidence,
  wordsPerMinute,
} from "@/components/interview/telemetry/speech";

describe("speech counting", () => {
  it("counts words and turns them into a pace", () => {
    expect(countWords("  one two\nthree ")).toBe(3);
    expect(countWords("   ")).toBe(0);
    expect(wordsPerMinute(20, 9)).toBe(133);
    expect(wordsPerMinute(20, 0)).toBe(0);
  });

  it("counts fillers regardless of case and punctuation", () => {
    expect(countFillerWords("Um, LIKE... it basically works", "en")).toBe(3);
    expect(countFillerWords("you know, you know", "en")).toBe(2);
    expect(countFillerWords("Ừm dạ, em làm web", "vi")).toBe(2);
  });

  it("counts 'kiểu như' once, like 'kiểu' on its own", () => {
    expect(countFillerWords("kiểu như vậy", "vi")).toBe(1);
    expect(countFillerWords("kiểu vậy", "vi")).toBe(1);
  });
});

describe("liveConfidence", () => {
  const good = {
    eyeContactOk: true, postureOk: true, smileDetected: true, hasTranscript: true, speechWpm: 120, fillerCount: 0,
  };

  it("ignores speech until there is a transcript", () => {
    expect(liveConfidence({ ...good, hasTranscript: false })).toBe(45);
    expect(liveConfidence({ ...good, eyeContactOk: false, postureOk: false, smileDetected: false, hasTranscript: false })).toBe(10);
  });

  it.each([[0, 65], [69, 69], [70, 77], [90, 85], [140, 85], [141, 77], [166, 69]])(
    "adds the pace band for %i wpm", (speechWpm, expected) => {
      expect(liveConfidence({ ...good, speechWpm })).toBe(expected);
    },
  );

  it("takes 3 points per filler word, down to zero", () => {
    expect(liveConfidence({ ...good, fillerCount: 3 })).toBe(76);
    expect(liveConfidence({ ...good, fillerCount: 30 })).toBe(65);
  });
});

describe("coachingMessageFor", () => {
  const fine = {
    framingState: "ok" as const, eyeContactOk: true, postureOk: true, hasTranscript: true, recordingSeconds: 9, speechWpm: 120,
  };

  it("puts framing first, then eye contact, then posture, then pace", () => {
    expect(coachingMessageFor({ ...fine, framingState: "missing", eyeContactOk: false }, "en")).toBe("Face not detected");
    expect(coachingMessageFor({ ...fine, eyeContactOk: false, postureOk: false }, "vi")).toBe("Hãy nhìn vào camera");
    expect(coachingMessageFor({ ...fine, postureOk: false }, "en")).toBe("Sit up straight");
  });

  it("comments on pace only after 8 seconds of transcript", () => {
    expect(coachingMessageFor({ ...fine, recordingSeconds: 8 }, "en")).toBe("Analyzing presentation...");
    expect(coachingMessageFor({ ...fine, hasTranscript: false }, "en")).toBe("Analyzing presentation...");
    expect(coachingMessageFor({ ...fine, speechWpm: 156 }, "vi")).toBe("Nói chậm lại một chút");
    expect(coachingMessageFor({ ...fine, speechWpm: 84 }, "vi")).toBe("Nói nhanh hơn hoặc rõ hơn");
    expect(coachingMessageFor({ ...fine, speechWpm: 0 }, "en")).toBe("Good pace!");
  });
});
