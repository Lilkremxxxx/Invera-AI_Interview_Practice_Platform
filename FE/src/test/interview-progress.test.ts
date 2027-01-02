import { describe, expect, it } from "vitest";

import {
  buildTelemetryAnswerReplay,
  buildTelemetryImprovementSummary,
  buildTelemetryProgressSeries,
} from "../lib/interview-progress";

describe("interview progress telemetry helpers", () => {
  it("builds a per-answer progress series from telemetry snapshots", () => {
    const series = buildTelemetryProgressSeries([
      {
        telemetry_data: {
          gazeRatio: 0.5,
          bodyPostureScore: 0.6,
          speakingPace: 120,
          fillerWordsCount: 8,
          presentationConfidence: 70,
        },
      },
      {
        telemetry_data: {
          gazeRatio: 0.72,
          bodyPostureScore: 0.84,
          speakingPace: 104,
          fillerWordsCount: 5,
          presentationConfidence: 82,
        },
      },
    ]);

    expect(series).toEqual([
      {
        label: "Q1",
        answerIndex: 1,
        gaze: 50,
        posture: 60,
        wpm: 120,
        fillers: 8,
        confidence: 70,
      },
      {
        label: "Q2",
        answerIndex: 2,
        gaze: 72,
        posture: 84,
        wpm: 104,
        fillers: 5,
        confidence: 82,
      },
    ]);
  });

  it("labels a point with the place of its question in the session", () => {
    const answers = [{ question_id: 11, telemetry_data: {} }, { question_id: 13, telemetry_data: {}, follow_up_telemetry_data: {} }];
    expect(buildTelemetryProgressSeries(answers, [11, 12, 13]).map(({ label }) => label)).toEqual(["Q1", "Q3", "Q3b"]);
  });

  it("summarizes improvement between the first and last telemetry points", () => {
    const summary = buildTelemetryImprovementSummary([
      {
        label: "Q1",
        answerIndex: 1,
        gaze: 50,
        posture: 60,
        wpm: 120,
        fillers: 8,
        confidence: 70,
      },
      {
        label: "Q2",
        answerIndex: 2,
        gaze: 72,
        posture: 84,
        wpm: 104,
        fillers: 5,
        confidence: 82,
      },
    ]);

    expect(summary).toEqual({
      gazeDelta: 22,
      postureDelta: 24,
      wpmDelta: -16,
      fillersDelta: -3,
      confidenceDelta: 12,
    });
  });

  it("keeps a missing score null and a real zero 0", () => {
    const session = (id: string, avg_score: number | null, answers: NonNullable<Parameters<typeof buildTelemetryAnswerReplay>[0]>["answers"]) => ({
      session_id: id,
      created_at: "2026-06-10T00:00:00Z",
      avg_score,
      summary: { gaze: 1, posture: 1, wpm: 1, fillers: 1, confidence: 1, blink: 1, tension: 1, answer_count: 1 },
      answers,
    });

    expect(
      buildTelemetryAnswerReplay(session("s", null, [
        { label: "Q1", question_id: 1, score: 0, score_source: "error" },
        { label: "Q2", question_id: 2, score: null },
        { label: "Q3", question_id: 3, score: 0, score_source: "guard" },
      ])).map((point) => point.score),
    ).toEqual([null, null, 0]);
  });

  it("builds an answer replay series including follow-up points", () => {
    const series = buildTelemetryAnswerReplay({
      session_id: "session-1",
      created_at: "2026-06-10T00:00:00Z",
      avg_score: 7.2,
      summary: {
        gaze: 62,
        posture: 70,
        wpm: 118,
        fillers: 6,
        confidence: 74,
        blink: 4,
        tension: 18,
        answer_count: 2,
      },
      answers: [
        {
          label: "Q1",
          question_id: 10,
          is_follow_up: false,
          score: 7.2,
          submitted_at: "2026-06-10T00:05:00Z",
          telemetry_data: {
            gazeRatio: 0.62,
            bodyPostureScore: 0.7,
            speakingPace: 118,
            fillerWordsCount: 6,
            presentationConfidence: 74,
            blinkRatio: 0.04,
            avgTensionScore: 0.18,
          },
        },
        {
          label: "Q1b",
          question_id: 10,
          is_follow_up: true,
          score: 8.0,
          submitted_at: "2026-06-10T00:07:00Z",
          telemetry_data: {
            gazeRatio: 0.7,
            bodyPostureScore: 0.78,
            speakingPace: 110,
            fillerWordsCount: 4,
            presentationConfidence: 81,
            blinkRatio: 0.03,
            avgTensionScore: 0.12,
          },
        },
      ],
    });

    expect(series[0]).toMatchObject({
      label: "Q1",
      isFollowUp: false,
      score: 7.2,
      gaze: 62,
      posture: 70,
      blink: 4,
      tension: 18,
    });
    expect(series[1]).toMatchObject({
      label: "Q1b",
      isFollowUp: true,
      score: 8,
      gaze: 70,
      posture: 78,
      blink: 3,
      tension: 12,
    });
  });
});
