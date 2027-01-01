import { ApiError, getLocalizedQuestionText, type AnswerOut, type QuestionOut, type ScoreSource, type SessionDetail } from '@/lib/api';
import { parseStructuredFeedback, type FeedbackCriterion, type ParsedFeedback } from '@/lib/feedback';
import { questionNumber } from '@/lib/interview-progress';
import { locateQuote } from '@/lib/quote';

export type ReviewLanguage = 'vi' | 'en';
export type ReviewState = 'loading' | 'notFound' | 'error' | 'empty' | 'scoring' | 'partial' | 'ready';
export type TurnStatus = 'unanswered' | 'pending' | 'failed' | 'scored';

// The API has no status field for an answer. These are the texts BE/app/api/endpoints/sessions.py stores instead.
// A failed answer also has the source 'error', except on rows from before that column.
const PENDING_FEEDBACK = 'PENDING';
const FAILED_FEEDBACK = ['Lỗi chấm điểm.', 'Lỗi xử lý.', 'Lỗi chấm follow-up.'];
const PENDING_TRANSCRIPT = 'Đang xử lý...';
const FAILED_TRANSCRIPT = '[Lỗi STT]';

const POLL_INTERVAL_MS = 3000;

export interface ReviewTurn {
  key: string;
  /** Place of the question in the session, from 1. A follow-up shares the number of its answer. */
  number: number;
  isFollowUp: boolean;
  question: QuestionOut | undefined;
  questionText: string | null;
  transcript: string;
  score: number | null;
  /** The AI did not grade this one: the score comes from keywords. */
  estimated: boolean;
  status: TurnStatus;
  feedback: ParsedFeedback | null;
  telemetry: AnswerOut['telemetry_data'];
}

export interface CriterionMention extends FeedbackCriterion {
  turn: ReviewTurn;
  range: [number, number] | null;
}

export interface CriterionGroup {
  key: string;
  title: string;
  counts: Record<'strong' | 'mixed' | 'weak', number>;
  /** Weakest first. */
  mentions: CriterionMention[];
}

function turnStatus(transcript: string, feedback: string | null | undefined, source: ScoreSource | null | undefined): TurnStatus {
  if (source === 'error') return 'failed';
  if (!feedback || feedback === PENDING_FEEDBACK) return 'pending';
  if (FAILED_FEEDBACK.includes(feedback.trim()) || transcript.trim() === FAILED_TRANSCRIPT) return 'failed';
  return 'scored';
}

/** The stored placeholders are not something the person said. */
const spokenText = (text: string) => ([PENDING_TRANSCRIPT, FAILED_TRANSCRIPT].includes(text.trim()) ? '' : text);

const answerStatus = (answer: AnswerOut) => turnStatus(answer.answer_text, answer.feedback, answer.score_source);

const isNotFound = (error: unknown) => error instanceof ApiError && [403, 404, 422].includes(error.status);

/** A client error will not go away by asking again. */
export const isRetryable = (error: unknown) => !(error instanceof ApiError && error.status >= 400 && error.status < 500);

export function reviewState({ session, isLoading, error }: {
  session: SessionDetail | undefined;
  isLoading: boolean;
  error: unknown;
}): ReviewState {
  if (!session) {
    if (isLoading) return 'loading';
    return isNotFound(error) ? 'notFound' : 'error';
  }
  if (session.answers.length === 0) return 'empty';
  const statuses = session.answers.map(answerStatus);
  if (statuses.includes('pending')) return 'scoring';
  return statuses.includes('failed') ? 'partial' : 'ready';
}

export function pollInterval(session: SessionDetail | undefined): number | false {
  if (!session) return false;
  const waitingForReport = session.status === 'COMPLETED' && !session.evaluation_report;
  const waitingForAnswer = session.answers.some((answer) => answer.feedback === PENDING_FEEDBACK);
  return waitingForReport || waitingForAnswer ? POLL_INTERVAL_MS : false;
}

/** The backend average counts a pending answer, and an old failed one without a source, as 0, so it is used only when every answer has a score. */
export function overallScore(session: SessionDetail) {
  const scored = session.answers.filter((answer) => answerStatus(answer) === 'scored');
  const total = session.answers.length;
  if (scored.length === total) return { value: session.avg_score, scored: total, total };
  const sum = scored.reduce((acc, answer) => acc + answer.score, 0);
  return { value: scored.length ? sum / scored.length : null, scored: scored.length, total };
}

export function buildTurns(session: SessionDetail, language: ReviewLanguage): ReviewTurn[] {
  const questionIds = session.questions.map(({ id }) => id);
  return session.answers.flatMap((answer, index) => {
    const number = questionNumber(questionIds, answer.question_id, index);
    const question = session.questions.find(({ id }) => id === answer.question_id);
    const status = answerStatus(answer);
    const turn: ReviewTurn = {
      key: answer.id,
      number,
      isFollowUp: false,
      question,
      questionText: question ? getLocalizedQuestionText(question, language) : null,
      transcript: spokenText(answer.answer_text),
      score: status === 'scored' ? answer.score : null,
      estimated: status === 'scored' && answer.score_source === 'fallback',
      status,
      feedback: status === 'scored' ? parseStructuredFeedback(answer.feedback) : null,
      telemetry: answer.telemetry_data,
    };
    if (!answer.follow_up_question_text) return [turn];

    const followUpText = answer.follow_up_answer_text ?? '';
    const followUpStatus = followUpText ? turnStatus(followUpText, answer.follow_up_feedback, answer.follow_up_score_source) : 'unanswered';
    return [turn, {
      key: `${answer.id}-follow-up`,
      number,
      isFollowUp: true,
      question: undefined,
      questionText: answer.follow_up_question_text,
      transcript: spokenText(followUpText),
      score: followUpStatus === 'scored' ? answer.follow_up_score ?? null : null,
      estimated: followUpStatus === 'scored' && answer.follow_up_score_source === 'fallback',
      status: followUpStatus,
      feedback: followUpStatus === 'scored' ? parseStructuredFeedback(answer.follow_up_feedback!) : null,
      telemetry: answer.follow_up_telemetry_data,
    }];
  });
}

// `_CRITERIA_NAME_VI` in scoring.py. One session can hold feedback in both languages.
const CRITERION_NAMES: Record<string, string> = {
  'Problem Understanding & Context': 'Hiểu vấn đề và bối cảnh',
  'Domain Knowledge & Accuracy': 'Độ chính xác nội dung/domain',
  'Reasoning & Analysis': 'Lập luận và bằng chứng',
  'Solution & Recommendation': 'Giải pháp/kết luận/khuyến nghị',
  'Feasibility & Risk Management': 'Khả thi và quản trị rủi ro',
  Communication: 'Giao tiếp',
};
const ENGLISH_NAMES = Object.fromEntries(Object.entries(CRITERION_NAMES).map(([en, vi]) => [vi, en]));
const LEVEL_ORDER = { weak: 0, mixed: 1, strong: 2 };

export function groupCriteria(turns: ReviewTurn[], language: ReviewLanguage): CriterionGroup[] {
  const groups = new Map<string, CriterionGroup>();
  for (const turn of turns) {
    for (const criterion of turn.feedback?.criteria ?? []) {
      const key = ENGLISH_NAMES[criterion.title] ?? criterion.title;
      const group = groups.get(key) ?? {
        key,
        title: language === 'vi' ? CRITERION_NAMES[key] ?? key : key,
        counts: { strong: 0, mixed: 0, weak: 0 },
        mentions: [],
      };
      if (criterion.assessment) group.counts[criterion.assessment] += 1;
      group.mentions.push({
        ...criterion,
        turn,
        range: criterion.quote ? locateQuote(criterion.quote, turn.transcript) : null,
      });
      groups.set(key, group);
    }
  }
  const order = ({ assessment }: CriterionMention) => (assessment ? LEVEL_ORDER[assessment] : 3);
  for (const group of groups.values()) group.mentions.sort((a, b) => order(a) - order(b));
  return [...groups.values()];
}

const sum = (values: number[]) => values.reduce((acc, value) => acc + value, 0);
const mean = (values: number[]) => sum(values) / values.length;
const numbers = (values: (number | null | undefined)[]) => values.filter((value): value is number => typeof value === 'number');

/** Each figure is null when no answer carries it. */
export function speakingStats(turns: ReviewTurn[]) {
  const telemetry = turns.map((turn) => turn.telemetry);
  const paces = numbers(telemetry.map((data) => data?.speakingPace)).filter((pace) => pace > 0);
  // The room has no live transcript to find pauses in, so it always reports 0: that means "not measured".
  const pauses = numbers(telemetry.map((data) => data?.longPausesCount)).filter((count) => count > 0);
  const fillers = numbers(telemetry.map((data) => data?.fillerWordsCount));
  if (!paces.length && !pauses.length && !fillers.length) return null;
  return {
    pace: paces.length ? Math.round(mean(paces)) : null,
    pauses: pauses.length ? sum(pauses) : null,
    fillers: fillers.length ? sum(fillers) : null,
  };
}

export function averageCameraTelemetry(answers: AnswerOut[]) {
  const data = answers.flatMap((answer) => (answer.telemetry_data ? [answer.telemetry_data] : []));
  if (data.length === 0) return null;
  const percent = (values: number[]) => Math.round(mean(values) * 100);
  return {
    gaze: percent(data.map((item) => item.gazeRatio ?? 0)),
    smile: percent(data.map((item) => item.smileRatio ?? 0)),
    posture: percent(data.map((item) => item.bodyPostureScore ?? (item.slouchRatio != null ? 1 - item.slouchRatio : 1))),
    stability: 100 - percent(data.map((item) => item.fidgetRatio ?? 0)),
    handGestures: sum(data.map((item) => item.handGestures ?? 0)),
    confidence: Math.round(mean(data.map((item) => item.presentationConfidence ?? 100))),
  };
}
