import type { SessionCatalogRole, SessionDetail, SessionOut, TelemetryOverviewOut, UserOut } from "../src/lib/api";
import { parseStructuredFeedback } from "../src/lib/feedback";
import { answer, failedAnswer, pendingAnswer, proFeedback, session } from "../src/test/review-fixtures";

// Recent, because the dashboard leaves out anything older than 30 days.
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

export const user: UserOut = {
  id: "user-1",
  email: "ung.vien@example.com",
  full_name: "Ứng Viên Mẫu",
  created_at: daysAgo(60),
  email_verified: true,
  plan_tier: "pro",
  plan_status: "active",
  can_start_new_session: true,
  can_use_qna: true,
};

export const catalog: SessionCatalogRole[] = [
  { major: "technology", role: "frontend", total_questions: 50, counts_by_level: { intern: 10, fresher: 10, junior: 10, mid: 10, senior: 10 } },
];

const telemetry = {
  gazeRatio: 0.8, smileRatio: 0.3, bodyPostureScore: 0.9, fidgetRatio: 0.1, handGestures: 4, presentationConfidence: 75, speakingPace: 128, fillerWordsCount: 3,
};

const finished = (id: string, days: number, fields: Partial<SessionDetail>) =>
  session({ id, created_at: daysAgo(days), completed_at: daysAgo(days), ...fields });

/** A session with its questions and no answers: the empty review page, and where the interview room starts. */
export const unfinished = (id: string, mode: string) =>
  session({ id, mode, status: "IN_PROGRESS", created_at: daysAgo(0), completed_at: null, avg_score: null, evaluation_report: null, answers: [] });

/** One session for each state of the review page. */
export const reviews = () => ({
  scored: finished("scored", 4, { answers: [answer("a1", 1, { telemetry_data: telemetry }), answer("a2", 2, { telemetry_data: telemetry })] }),
  scoring: finished("scoring", 1, { avg_score: 3.5, evaluation_report: null, answers: [answer("a1", 1), pendingAnswer("a2", 2)] }),
  failed: finished("failed", 2, { answers: [answer("a1", 1), { ...failedAnswer("a2", 2), score_source: "error" }] }),
  provisional: finished("provisional", 3, { avg_score: 5, answers: [answer("a1", 1, { score: 5, score_source: "fallback" }), answer("a2", 2, { score: 5 })] }),
  empty: unfinished("empty", "camera"),
});

/**
 * The Vietnamese a user of the English pages still sees, because it is stored that way: their name and its initials, the
 * questions and answers of a session held in Vietnamese, and what the AI wrote about them. The headings around it are ours.
 */
export const storedText = () => {
  const { questions, answers, evaluation_report } = session();
  const { criteria, summary: verdict, strengths, gaps, followUp } = parseStructuredFeedback(proFeedback);
  return [
    user.full_name!, "ỨV",
    ...questions.flatMap(({ text, category }) => [text, category]),
    ...answers.map(({ answer_text }) => answer_text),
    ...criteria.flatMap(({ quote, evidence, missing }) => [quote, evidence, missing]),
    verdict, ...strengths, ...gaps, ...followUp,
    evaluation_report!.split("\n- ")[1],
  ].filter((value): value is string => Boolean(value));
};

/** What the list endpoint returns for a session: no questions and no answers. */
export const summary = ({ questions: _questions, answers: _answers, ...rest }: SessionDetail): SessionOut => rest;

export const telemetryOverview = (sessions: SessionDetail[]): TelemetryOverviewOut => ({
  sessions: sessions.filter(({ answers }) => answers.some((item) => item.telemetry_data)).map((item) => ({
    session_id: item.id,
    role: item.role,
    level: item.level,
    mode: item.mode,
    created_at: item.created_at,
    completed_at: item.completed_at,
    avg_score: item.avg_score,
    summary: { gaze: 80, posture: 90, wpm: 128, fillers: 3, confidence: 75, blink: 20, tension: 15, answer_count: item.answers.length },
    answers: item.answers.map(({ question_id, score, submitted_at, telemetry_data }, index) => ({
      label: `Q${index + 1}`, question_id, is_follow_up: false, score, submitted_at, telemetry_data,
    })),
  })),
});
