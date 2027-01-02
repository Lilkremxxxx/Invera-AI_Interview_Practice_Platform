import React from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";

import Sessions from "../pages/Sessions";
import { PENDING_SESSION_COMPLETION_KEY, clearPendingSessionCompletion, markPendingSessionCompletion } from "../lib/session-completion";

const testState = vi.hoisted(() => ({
  sessionsData: [] as Array<{
    id: string;
    role: string;
    level: string;
    mode: string;
    status: string;
    created_at: string;
    question_count: number;
    avg_score: number | null;
    evaluation_report: string | null;
  }>,
  updatedAt: 1,
  downloadAllPdf: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: testState.sessionsData,
    dataUpdatedAt: testState.updatedAt,
    isLoading: false,
    error: null,
  }),
}));

vi.mock("../contexts/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: (_section: string, key: string) => key,
  }),
}));

vi.mock("../contexts/AuthContext", () => ({
  useAuthContext: () => ({
    user: { id: "user-1", is_admin: false, plan_tier: "pro", plan_status: "active" },
  }),
}));

vi.mock("../hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("../lib/mock-data", () => ({
  roleLabelMap: {
    frontend: { en: "Frontend", vi: "Frontend" },
  },
}));

vi.mock("../lib/plans", () => ({
  canExportSessions: () => false,
}));

vi.mock("../lib/score", () => ({
  formatScore: (score: number | null) => (score == null ? "-" : `${score}`),
  getScoreTextClass: () => "",
}));

vi.mock("../lib/api", () => ({
  sessionsApi: {
    downloadAllPdf: testState.downloadAllPdf,
  },
}));

describe("Sessions pending completion message", () => {
  beforeEach(() => {
    sessionStorage.clear();
    testState.sessionsData = [];
    testState.downloadAllPdf.mockReset();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("shows the pending grading message when a completion marker exists", async () => {
    sessionStorage.setItem(
      PENDING_SESSION_COMPLETION_KEY,
      JSON.stringify({
        sessionId: "session-1",
        status: "completing",
        startedAt: Date.now(),
      }),
    );
    testState.sessionsData = [
      {
        id: "session-1",
        role: "frontend",
        level: "junior",
        mode: "camera",
        status: "IN_PROGRESS",
        created_at: "2026-05-05T00:00:00Z",
        question_count: 1,
        avg_score: null,
        evaluation_report: null,
      },
    ];

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sessions />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Hãy chờ chút Invera chấm điểm cho bạn/i)).toBeInTheDocument();
    });
  });

  it("clears the message once the pending session becomes completed", async () => {
    sessionStorage.setItem(
      PENDING_SESSION_COMPLETION_KEY,
      JSON.stringify({
        sessionId: "session-2",
        status: "completing",
        startedAt: Date.now(),
      }),
    );
    testState.sessionsData = [
      {
        id: "session-2",
        role: "frontend",
        level: "junior",
        mode: "camera",
        status: "IN_PROGRESS",
        created_at: "2026-05-05T00:00:00Z",
        question_count: 1,
        avg_score: null,
        evaluation_report: null,
      },
    ];

    const { rerender } = render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sessions />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Hãy chờ chút Invera chấm điểm cho bạn/i)).toBeInTheDocument();
    });

    testState.sessionsData = [
      {
        id: "session-2",
        role: "frontend",
        level: "junior",
        mode: "camera",
        status: "COMPLETED",
        created_at: "2026-05-05T00:00:00Z",
        question_count: 1,
        avg_score: 8.2,
        evaluation_report: "done",
      },
    ];

    rerender(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sessions />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.queryByText(/Hãy chờ chút Invera chấm điểm cho bạn/i)).not.toBeInTheDocument();
    });
    expect(sessionStorage.getItem(PENDING_SESSION_COMPLETION_KEY)).toBeNull();
  });

  it("tells about the grading in a status message that covers nothing", async () => {
    markPendingSessionCompletion("session-3");
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sessions />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Hãy chờ chút Invera chấm điểm cho bạn"));
    expect(document.querySelector(".fixed")).toBeNull();
  });

  it("drops the message when finishing the session failed", async () => {
    markPendingSessionCompletion("session-4");
    const page = (
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sessions />
      </MemoryRouter>
    );
    const { rerender } = render(page);
    await screen.findByText(/Hãy chờ chút/);

    clearPendingSessionCompletion(); // what the interview room does then
    testState.updatedAt += 1;
    rerender(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Sessions /></MemoryRouter>);
    await waitFor(() => expect(screen.queryByText(/Hãy chờ chút/)).not.toBeInTheDocument());
  });

  it("says a completed session without an average was not scored, not that it is waiting", () => {
    const row = (id: string, status: string, avg_score: number | null) => ({
      id, role: "frontend", level: "junior", mode: "camera", status,
      created_at: "2026-05-05T00:00:00Z", question_count: 1, avg_score, evaluation_report: null,
    });
    testState.sessionsData = [row("failed", "COMPLETED", null), row("zero", "COMPLETED", 0), row("open", "IN_PROGRESS", null)];

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sessions />
      </MemoryRouter>,
    );

    const link = (id: string) => screen.getAllByRole("link").find((item) => item.getAttribute("href") === `/app/sessions/${id}`)!;
    expect(link("failed")).toHaveTextContent("Không có điểm");
    expect(link("failed")).toHaveTextContent("Hoàn thành");
    expect(link("failed")).not.toHaveTextContent("Đợi AI chấm điểm");
    expect(link("zero")).toHaveTextContent("Đợi AI chấm điểm");
    expect(link("zero")).not.toHaveTextContent("Không có điểm");
    expect(link("open")).not.toHaveTextContent("Không có điểm");
  });
});
