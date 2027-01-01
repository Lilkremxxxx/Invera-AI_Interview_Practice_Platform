import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Dashboard from "../pages/Dashboard";

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: any) => (
    <div>
      {React.isValidElement(children) ? React.cloneElement(children as React.ReactElement, { children: null }) : null}
      <div data-testid="chart-tooltip">custom-tooltip</div>
    </div>
  ),
  AreaChart: ({ data }: any) => <div data-testid="area-chart" data-chart={JSON.stringify(data)} />,
  Area: () => null,
  LineChart: ({ data }: any) => (
    <div data-testid="line-chart" data-chart={JSON.stringify(data)}>
      <div>Score</div>
      <div>Date</div>
      <div>Eye contact</div>
      <div>Posture</div>
      <div>Confidence</div>
      <div>Fillers</div>
      <div>Blink</div>
      <div>Tension</div>
    </div>
  ),
  Line: ({ name }: any) => <div>{name}</div>,
  BarChart: ({ data }: any) => <div>{JSON.stringify(data)}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: ({ content }: any) => <div data-testid="chart-tooltip">{content ? "custom-tooltip" : "default-tooltip"}</div>,
  LabelList: () => null,
  Label: ({ value }: any) => <div>{value}</div>,
}));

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

describe("Dashboard telemetry chart", () => {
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

  it("renders multi-metric telemetry with toggles, deltas, and a custom tooltip", async () => {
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

    await waitFor(() => {
      expect(screen.getByText("Camera progress over time")).toBeInTheDocument();
    });

    expect(screen.getByTestId("line-chart")).toBeInTheDocument();
    expect(screen.getAllByTestId("chart-tooltip").some((node) => node.textContent === "custom-tooltip")).toBe(true);
    expect(screen.getAllByText("Score").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Date").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Eye contact").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Posture").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Confidence").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Fillers").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Blink").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tension").length).toBeGreaterThan(0);
    expect(screen.getByText("Skill breakdown")).toBeInTheDocument();
    expect(screen.getByText("Eye contact and confidence now reflect your actual camera telemetry across completed sessions.")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /eye contact/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("+4").length).toBeGreaterThan(0);
    expect(screen.getAllByText("-2").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /wpm/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /wpm/i })).toHaveAttribute("aria-pressed", "false");
    });
  });

  it("renders empty state with zero values and no demo notice when there are no sessions", async () => {
    listSessions.mockResolvedValue([]);
    telemetryOverview.mockResolvedValue({ sessions: [] });

    renderDashboard();

    // Wait for loader to disappear
    await waitFor(() => {
      expect(screen.getByText("Camera progress over time")).toBeInTheDocument();
    });

    // Verify header is there
    expect(screen.getByText("Hi, candidate 👋")).toBeInTheDocument();

    // Verify demo notice is NOT present
    expect(screen.queryByText(/Đang hiển thị dữ liệu mẫu/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Showing demo data/)).not.toBeInTheDocument();

    // Verify KPIs are 0
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
    expect(screen.getByText("0/10")).toBeInTheDocument();

    // Verify empty state messages
    expect(screen.getByText("No progress data yet. Complete actual interviews to view.")).toBeInTheDocument();
    expect(screen.getByText("noSessions")).toBeInTheDocument();
  });

  const completed = (id: string, day: string, avg_score: number | null, evaluation_report: string | null = "done") => ({
    id, user_id: "user-1", role: "frontend", level: "junior", mode: "camera", status: "COMPLETED",
    created_at: `2026-06-${day}T10:00:00Z`, completed_at: `2026-06-${day}T10:30:00Z`, avg_score, question_count: 1, evaluation_report,
  });

  it("leaves a session without an average out of the average and the chart, and keeps a real zero", async () => {
    listSessions.mockResolvedValue([completed("none", "14", null), completed("good", "12", 8), completed("zero", "10", 0)]);
    telemetryOverview.mockResolvedValue({ sessions: [] });

    renderDashboard();

    expect(await screen.findByText("4.0/10")).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("area-chart").dataset.chart!)).toEqual([{ label: "10/06", score: 0 }, { label: "12/06", score: 8 }]);
    // Skills are only known from the camera.
    expect(screen.queryByText(/React patterns/)).not.toBeInTheDocument();
    expect(screen.getAllByText("Not enough camera telemetry yet to build this dashboard.")).toHaveLength(2);
  });

  it.each([["with a report", "done"], ["without a report", null]])(
    "says a completed session %s was not scored, instead of waiting or needs work",
    async (_, report) => {
      listSessions.mockResolvedValue([completed("none", "14", null, report)]);
      telemetryOverview.mockResolvedValue({ sessions: [] });

      renderDashboard();

      const row = (await screen.findByText("Completed")).closest("a");
      expect(row).toHaveAttribute("href", "/app/sessions/none");
      expect(row).toHaveTextContent("Not scored");
      expect(row).not.toHaveTextContent(/waiting|needs work/i);
      expect(screen.queryByTestId("area-chart")).not.toBeInTheDocument();
      // The average, the progress chart and the row itself.
      expect(screen.getAllByText("Not scored")).toHaveLength(3);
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

    expect(await screen.findByText("Main answer · Not scored")).toBeInTheDocument();
    expect(screen.getByText("Main answer · 0.0/10")).toBeInTheDocument();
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

    expect(await screen.findByText("Câu chính · 8.0/10")).toBeInTheDocument();
    expect(screen.getByText("Câu hỏi thêm · 8.0/10")).toBeInTheDocument();
    expect(screen.getByText("8.0/10 điểm")).toBeInTheDocument();
    screen.getByTestId("line-chart").remove(); // the mock above holds English words
    expect(container).not.toHaveTextContent(/eye contact|confidence|posture|fillers|blink|tension|telemetry|drill/i);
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

    expect(await screen.findByText("Q2")).toBeInTheDocument(); // the newest session with numbers is the one on show
    expect(screen.getAllByText("Eye contact: 50%")).toHaveLength(1);
    expect(screen.queryByText("Eye contact: 0%")).not.toBeInTheDocument();
    expect(screen.queryByText("Confidence: 100%")).not.toBeInTheDocument();
  });
});
