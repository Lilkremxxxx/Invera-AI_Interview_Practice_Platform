import { describe, expect, it } from 'vitest';

import { ApiError } from '../lib/api';
import {
  averageCameraTelemetry,
  buildTurns,
  groupCriteria,
  overallScore,
  pollInterval,
  reviewState,
  speakingStats,
} from '../pages/session-detail/review-model';
import { answer, failedAnswer, freeFeedback, pendingAnswer, proFeedback, question, session } from './review-fixtures';

const apiError = (status: number) => new ApiError('x', status);
const stateOf = (fields: Parameters<typeof session>[0]) =>
  reviewState({ session: session(fields), isLoading: false, error: null });

describe('reviewState', () => {
  it('covers loading and load failures', () => {
    expect(reviewState({ session: undefined, isLoading: true, error: null })).toBe('loading');
    expect(reviewState({ session: undefined, isLoading: false, error: new Error('network') })).toBe('error');
    expect(reviewState({ session: undefined, isLoading: false, error: apiError(500) })).toBe('error');
    for (const status of [403, 404, 422]) {
      expect(reviewState({ session: undefined, isLoading: false, error: apiError(status) })).toBe('notFound');
    }
  });

  it('keeps showing the session when a background poll fails', () => {
    expect(reviewState({ session: session(), isLoading: false, error: apiError(500) })).toBe('ready');
  });

  it('picks empty, scoring, partial and ready from the answers', () => {
    expect(stateOf({ answers: [] })).toBe('empty');
    expect(stateOf({ answers: [pendingAnswer('a1', 1), failedAnswer('a2', 2)] })).toBe('scoring');
    expect(stateOf({ answers: [answer('a1', 1), failedAnswer('a2', 2)] })).toBe('partial');
    expect(stateOf({ answers: [answer('a1', 1, { answer_text: '[Lỗi STT]' })] })).toBe('partial');
    expect(stateOf({})).toBe('ready');
  });
});

describe('pollInterval', () => {
  it('polls every 3 s while an answer or the report is pending, and stops after that', () => {
    expect(pollInterval(undefined)).toBe(false);
    expect(pollInterval(session())).toBe(false);
    expect(pollInterval(session({ evaluation_report: null }))).toBe(3000);
    expect(pollInterval(session({ status: 'IN_PROGRESS', evaluation_report: null }))).toBe(false);
    expect(pollInterval(session({ status: 'IN_PROGRESS', answers: [pendingAnswer('a1', 1)] }))).toBe(3000);
  });
});

describe('where a score came from', () => {
  it('treats the source error as failed, whatever the feedback says', () => {
    expect(stateOf({ answers: [answer('a1', 1), answer('a2', 2, { score: 0, score_source: 'error', feedback: 'Anything' })] })).toBe('partial');
    const [turn, followUp] = buildTurns(session({
      answers: [answer('a1', 1, {
        score: 0, score_source: 'error', feedback: 'Anything',
        follow_up_question_text: 'Vì sao?', follow_up_answer_text: 'Vì nhanh hơn.',
        follow_up_score: 0, follow_up_score_source: 'error', follow_up_feedback: 'Anything',
      })],
    }), 'vi');
    expect([turn.status, turn.score, followUp.status, followUp.score]).toEqual(['failed', null, 'failed', null]);
  });

  it('marks only a fallback score as estimated', () => {
    const estimated = (['model', 'guard', 'fallback', 'error', null, undefined] as const)
      .map((score_source) => buildTurns(session({ answers: [answer('a1', 1, { score_source })] }), 'vi')[0].estimated);
    expect(estimated).toEqual([false, false, true, false, false, false]);
  });
});

describe('overallScore', () => {
  it('uses the backend average when every answer is scored', () => {
    expect(overallScore(session({ avg_score: 6.4 }))).toEqual({ value: 6.4, scored: 2, total: 2 });
  });

  it('leaves pending and failed answers out instead of counting them as 0', () => {
    const mixed = session({ avg_score: 2.7, answers: [answer('a1', 1, { score: 8 }), failedAnswer('a2', 2), pendingAnswer('a3', 3)] });
    expect(overallScore(mixed)).toEqual({ value: 8, scored: 1, total: 3 });
    expect(overallScore(session({ avg_score: 0, answers: [failedAnswer('a1', 1)] }))).toEqual({ value: null, scored: 0, total: 1 });
  });
});

describe('buildTurns', () => {
  it('adds a follow-up after its answer, with its own status', () => {
    const turns = buildTurns(session({
      answers: [
        answer('a1', 1, { follow_up_question_text: 'Vì sao?', follow_up_answer_text: 'Vì nhanh hơn.', follow_up_score: 6, follow_up_feedback: proFeedback }),
        answer('a2', 2, { follow_up_question_text: 'Sau đó?' }),
      ],
    }), 'vi');
    expect(turns.map(({ key, number, isFollowUp, status }) => [key, number, isFollowUp, status])).toEqual([
      ['a1', 1, false, 'scored'],
      ['a1-follow-up', 1, true, 'scored'],
      ['a2', 2, false, 'scored'],
      ['a2-follow-up', 2, true, 'unanswered'],
    ]);
  });

  it('numbers an answer by its question in the session, so a skipped question keeps its number', () => {
    const questions = [question(1, 'Một?'), question(2, 'Hai?'), question(3, 'Ba?')];
    const turns = buildTurns(session({ questions, answers: [answer('a3', 3, { follow_up_question_text: 'Sau đó?' }), answer('a1', 1)] }), 'vi');
    expect(turns.map(({ key, number }) => [key, number])).toEqual([['a3', 3], ['a3-follow-up', 3], ['a1', 1]]);
  });
});

describe('buildTurns placeholders', () => {
  it('shows what was said while scoring, but not the texts the backend stores in its place', () => {
    const transcripts = buildTurns(session({
      answers: [
        answer('a1', 1, { feedback: 'PENDING', answer_text: 'Em sửa lỗi.' }),
        pendingAnswer('a2', 2),
        answer('a3', 2, { answer_text: '[Lỗi STT]' }),
      ],
    }), 'vi').map((turn) => turn.transcript);
    expect(transcripts).toEqual(['Em sửa lỗi.', '', '']);
  });
});

describe('groupCriteria', () => {
  it('joins one criterion over several answers and languages, weakest first', () => {
    const english = `Summary: Fine.\n\nScoring criteria:\n- Problem Understanding & Context - weak: Quote: “we were late” | Evaluation: Thin.`;
    const turns = buildTurns(session({ answers: [answer('a1', 1), answer('a2', 2, { feedback: english, answer_text: 'So we were late.' })] }), 'vi');
    const [context, solution] = groupCriteria(turns, 'vi');
    expect(context.title).toBe('Hiểu vấn đề và bối cảnh');
    expect(context.counts).toEqual({ strong: 1, mixed: 0, weak: 1 });
    expect(context.mentions.map((mention) => mention.turn.key)).toEqual(['a2', 'a1']);
    expect(context.mentions[0].range).toEqual([3, 15]);
    expect(solution.counts).toEqual({ strong: 0, mixed: 0, weak: 1 });
    expect(groupCriteria(turns, 'en')[0].title).toBe('Problem Understanding & Context');
  });

  it('has levels but no quotes for free feedback, and nothing for failed answers', () => {
    const groups = groupCriteria(buildTurns(session({ answers: [answer('a1', 1, { feedback: freeFeedback }), failedAnswer('a2', 2)] }), 'vi'), 'vi');
    expect(groups).toHaveLength(2);
    expect(groups.every((group) => group.mentions.every(({ quote, range }) => !quote && !range))).toBe(true);
  });
});

describe('telemetry', () => {
  it('sums pauses and fillers, averages pace, and is null without data', () => {
    const turns = buildTurns(session({
      answers: [
        answer('a1', 1, { telemetry_data: { speakingPace: 120, longPausesCount: 2, fillerWordsCount: 3 } }),
        answer('a2', 2, { telemetry_data: { speakingPace: 0, longPausesCount: 1 } }),
      ],
    }), 'vi');
    expect(speakingStats(turns)).toEqual({ pace: 120, pauses: 3, fillers: 3 });
    expect(speakingStats(buildTurns(session(), 'vi'))).toBeNull();
  });

  it('shows no pause count when the room reported 0, because the room cannot measure pauses yet', () => {
    const turns = buildTurns(session({
      answers: [answer('a1', 1, { telemetry_data: { speakingPace: 120, longPausesCount: 0, fillerWordsCount: 0 } })],
    }), 'vi');
    expect(speakingStats(turns)).toEqual({ pace: 120, pauses: null, fillers: 0 });
  });

  it('averages the camera indicators as the page did before', () => {
    expect(averageCameraTelemetry(session().answers)).toBeNull();
    expect(averageCameraTelemetry([
      answer('a1', 1, { telemetry_data: { gazeRatio: 0.8, smileRatio: 0.2, slouchRatio: 0.1, fidgetRatio: 0.1, handGestures: 4, presentationConfidence: 80 } }),
      answer('a2', 2, { telemetry_data: { gazeRatio: 0.6, bodyPostureScore: 0.7, handGestures: 3 } }),
      answer('a3', 2),
    ])).toEqual({ gaze: 70, smile: 10, posture: 80, stability: 95, handGestures: 7, confidence: 90 });
  });
});
