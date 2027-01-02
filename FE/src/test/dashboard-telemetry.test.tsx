import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Dashboard from "../pages/Dashboard";

const ui = vi.hoisted(() => ({ language: "en" }));
vi.mock("../contexts/LanguageContext", () => ({
  useLanguage: () => ({
    language: ui.language,
    t: (_section: string, key: string) => key,
  }),
}));

vi.mock("../contexts/AuthContext", () => ({
  useAuthContext: () => ({
    user: {
      id: "user-1",
      email: "candidate@example.com",
      is_admin: false,
      can_start_new_session: true,
    },
  }),
}));

const listSessions = vi.fn();
const telemetryOverview = vi.fn();

vi.mock("../lib/api", async () => {
  const actual = await vi.importActual("../lib/api");
  return {
    ...actual,
    sessionsApi: {
      list: (...args: any[]) => listSessions(...args),
      telemetryOverview: (...args: any[]) => telemetryOverview(...args),
    },
  };
});

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The cells of the table row that starts with this name, without the small line chart. */
const cells = async (name: string) =>
  within((await screen.findByRole("rowheader", { name })).closest("tr")!).getAllByRole("cell").map((cell) => cell.textContent);
const columns = () => screen.queryAllByTestId("score-column").map((column) => column.textContent);

describe("Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Dashboard only charts the last 30 days; pin "now" next to the fixture dates.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-20T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    ui.language = "en";
  });

  it("compares the newest measured session with the one before it", async () => {
    listSessions.mockResolvedValue([
      {
        id: "session-1",
        user_id: "user-1",
        role: "frontend",
        level: "junior",
        mode: "camera",
        status: "COMPLETED",
        created_at: "2026-06-10T10:00:00Z",
        completed_at: "2026-06-10T10:30:00Z",
        avg_score: 8.1,
        question_count: 5,
      },
      {
        id: "session-2",
        user_id: "user-1",
        role: "frontend",
        level: "junior",
        mode: "camera",
        status: "COMPLETED",
        created_at: "2026-06-14T10:00:00Z",
        completed_at: "2026-06-14T10:30:00Z",
        avg_score: 8.5,
        question_count: 5,
      },
    ]);

    telemetryOverview.mockResolvedValue({
      sessions: [
        {
          session_id: "session-1",
          role: "frontend",
          level: "junior",
          mode: "camera",
          created_at: "2026-06-10T10:00:00Z",
          completed_at: "2026-06-10T10:30:00Z",
          avg_score: 8.1,
          summary: {
            gaze: 74,
            posture: 69,
            wpm: 128,
            fillers: 4,
            confidence: 81,
            blink: 22,
            tension: 31,
            answer_count: 10,
          },
          answers: [
            {
              label: "Q1",
              question_id: 101,
              is_follow_up: false,
              score: 8.1,
              submitted_at: "2026-06-10T10:05:00Z",
              telemetry_data: {
                gazeRatio: 0.74,
                bodyPostureScore: 0.69,
                speakingPace: 128,
                fillerWordsCount: 4,
                presentationConfidence: 0.81,
                blinkRatio: 0.22,
                avgTensionScore: 0.31,
              },
            },
          ],
        },
        {
          session_id: "session-2",
          role: "frontend",
          level: "junior",
          mode: "camera",
          created_at: "2026-06-14T10:00:00Z",
          completed_at: "2026-06-14T10:30:00Z",
          avg_score: 8.5,
          summary: {
            gaze: 78,
            posture: 73,
            wpm: 132,
            fillers: 2,
            confidence: 85,
            blink: 18,
            tension: 25,
            answer_count: 10,
          },
          answers: [
            {
              label: "Q1",
              question_id: 201,
              is_follow_up: false,
              score: 8.5,
              submitted_at: "2026-06-14T10:05:00Z",
              telemetry_data: {
                gazeRatio: 0.78,
                bodyPostureScore: 0.73,
                speakingPace: 132,
                fillerWordsCount: 2,
                presentationConfidence: 0.85,
                blinkRatio: 0.18,
                avgTensionScore: 0.25,
              },
            },
          ],
        },
      ],
    });

    renderDashboard();

    // Current value, change, and an empty text for the line chart.
    expect(await cells("Eye contact")).toEqual(["78%", "+4, better", ""]);
    expect(await cells("Tension")).toEqual(["25%", "−6, better", ""]);
    expect(await cells("Pace")).toEqual(["132 words/min", "+4", ""]); // faster is neither better nor worse
    expect(await cells("Fillers")).toEqual(["2 words", "−2, better", ""]);
    expect(columns()).toEqual(["8.110/06", "8.514/06"]);
    expect(screen.getByText("Average of 2 scored sessions")).toBeInTheDocument();
    expect(screen.getByText("2 sessions, 2 finished, 10 questions")).toBeInTheDocument();
  });

  it("invites a new user to start, without any figures", async () => {
    listSessions.mockResolvedValue([]);
    telemetryOverview.mockResolvedValue({ sessions: [] });

    renderDashboard();

    expect(await screen.findByRole("heading", { level: 1, name: "Say your first answer" })).toBeInTheDocument();
    expect(screen.getByText("Hi, candidate")).toBeInTheDocument();
    expect(screen.getByText("noSessions")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "newSession" })).toHaveAttribute("href", "/app/new");
    expect(screen.queryByText(/\/10/)).not.toBeInTheDocument();
  });

  const completed = (id: string, day: string, avg_score: number | null, evaluation_report: string | null = "done") => ({
    id, user_id: "user-1", role: "frontend", level: "junior", mode: "camera", status: "COMPLETED",
    created_at: `2026-06-${day}T10:00:00Z`, completed_at: `2026-06-${day}T10:30:00Z`, avg_score, question_count: 1, evaluation_report,
  });

  it("leaves a session without an average out of the average and the chart, and keeps a real zero", async () => {
    listSessions.mockResolvedValue([completed("none", "14", null), completed("good", "12", 8), completed("zero", "10", 0)]);
    telemetryOverview.mockResolvedValue({ sessions: [] });

    renderDashboard();

    expect((await screen.findByText("Average of 2 scored sessions")).previousSibling).toHaveTextContent("4.0/10");
    expect(columns()).toEqual(["0.010/06", "8.012/06"]);
    expect(screen.getByText("There are no camera measurements for this selection yet.")).toBeInTheDocument();
  });

  it.each([["with a report", "done"], ["without a report", null]])(
    "says a completed session %s was not scored, instead of waiting or needs work",
    async (_, report) => {
      listSessions.mockResolvedValue([completed("none", "14", null, report)]);
      telemetryOverview.mockResolvedValue({ sessions: [] });

      renderDashboard();

      const row = (await screen.findByText("Not scored")).closest("a");
      expect(row).toHaveAttribute("href", "/app/sessions/none");
      expect(row).toHaveTextContent("Completed");
      expect(row).not.toHaveTextContent(/waiting|needs work/i);
      expect(columns()).toEqual([]);
      expect(screen.getByText("No scored session yet")).toBeInTheDocument();
    },
  );

  it("does not show 0 for an answer that failed in the camera drill-down", async () => {
    const answer = (label: string, score_source: string) => ({
      label, question_id: 1, is_follow_up: false, score: 0, score_source, submitted_at: null, telemetry_data: { gazeRatio: 0.5 },
    });
    listSessions.mockResolvedValue([completed("none", "14", 0)]);
    telemetryOverview.mockResolvedValue({
      sessions: [{
        session_id: "none", role: "frontend", level: "junior", mode: "camera", created_at: "2026-06-14T10:00:00Z", avg_score: 0,
        summary: { gaze: 50, posture: 50, wpm: 100, fillers: 1, confidence: 50, blink: 1, tension: 1, answer_count: 2 },
        answers: [answer("Q1", "error"), answer("Q2", "guard")],
      }],
    });

    renderDashboard();

    expect((await cells("Q1"))[0]).toBe("Not scored");
    expect((await cells("Q2"))[0]).toBe("0.0/10");
  });

  it("has no English labels in Vietnamese", async () => {
    ui.language = "vi";
    const answer = (label: string, is_follow_up: boolean) => ({
      label, question_id: 1, is_follow_up, score: 8, submitted_at: null, telemetry_data: { gazeRatio: 0.5, presentationConfidence: 50 },
    });
    listSessions.mockResolvedValue([completed("one", "14", 8)]);
    telemetryOverview.mockResolvedValue({
      sessions: [{
        session_id: "one", role: "frontend", level: "junior", mode: "camera", created_at: "2026-06-14T10:00:00Z", avg_score: 8,
        summary: { gaze: 50, posture: 50, wpm: 100, fillers: 1, confidence: 50, blink: 1, tension: 1, answer_count: 2 },
        answers: [answer("Q1", false), answer("Q1b", true)],
      }],
    });

    const { container } = renderDashboard();

    expect(await cells("Q1")).toEqual(["8.0/10", "50%", "50%"]);
    expect(await cells("Q1b câu hỏi thêm")).toEqual(["8.0/10", "50%", "50%"]);
    expect(container).not.toHaveTextContent(/eye contact|confidence|posture|fillers|blink|tension|telemetry|score|session\b|average/i);
  });

  it("shows no camera numbers for an answer or a session that has none", async () => {
    const answer = (label: string, telemetry_data: object | null) => ({
      label, question_id: 1, is_follow_up: false, score: 8, submitted_at: null, telemetry_data,
    });
    const session = (session_id: string, day: string, gaze: number, answers: ReturnType<typeof answer>[]) => ({
      session_id, role: "frontend", level: "junior", mode: "camera", created_at: `2026-06-${day}T10:00:00Z`, avg_score: 8, answers,
      summary: { gaze, posture: gaze, wpm: 0, fillers: 0, confidence: gaze, blink: 0, tension: 0, answer_count: answers.filter((item) => item.telemetry_data).length },
    });
    listSessions.mockResolvedValue([completed("mixed", "12", 8), completed("unmeasured", "14", 8)]);
    telemetryOverview.mockResolvedValue({
      sessions: [
        session("unmeasured", "14", 0, [answer("Q1", null)]),
        session("mixed", "12", 50, [answer("Q1", { gazeRatio: 0.5, presentationConfidence: 50 }), answer("Q2", null)]),
      ],
    });

    renderDashboard();

    // The newest session with numbers is the one on show. With nothing before it there is no change to report.
    expect(await cells("Eye contact")).toEqual(["50%"]);
    expect(await cells("Q1")).toEqual(["8.0/10", "50%", "50%"]);
    expect(await cells("Q2")).toEqual(["8.0/10", "Not measured"]);
  });

  it("opens on the unfinished session", async () => {
    listSessions.mockResolvedValue([completed("good", "12", 8), { ...completed("open", "14", null, null), status: "IN_PROGRESS" }]);
    telemetryOverview.mockResolvedValue({ sessions: [] });

    renderDashboard();

    expect(await screen.findByRole("link", { name: "Open unfinished session" })).toHaveAttribute("href", "/app/sessions/open");
  });

  it("shows one role and one period at a time", async () => {
    listSessions.mockResolvedValue([completed("new", "18", 9), completed("old", "08", 5), { ...completed("other", "17", 2), role: "backend" }]);
    telemetryOverview.mockResolvedValue({ sessions: [] });

    renderDashboard();

    expect(await screen.findByText("Average of 2 scored sessions")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "7 days" }));
    expect(columns()).toEqual(["9.018/06"]);
    fireEvent.click(screen.getByRole("button", { name: "Backend Developer" }));
    expect(columns()).toEqual(["2.017/06"]);
  });
});
