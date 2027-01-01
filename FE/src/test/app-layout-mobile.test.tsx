import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AppLayout } from "../components/layout/AppLayout";
import { LanguageProvider } from "../contexts/LanguageContext";

vi.mock("../contexts/AuthContext", () => ({
  useAuthContext: () => ({
    user: { email: "candidate@example.com", full_name: "Candidate", is_admin: false },
    logout: vi.fn(),
  }),
}));

const initialWidth = window.innerWidth;

function renderAt(width: number) {
  window.innerWidth = width;
  localStorage.setItem("invera-language", "en");
  return render(
    <LanguageProvider>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={["/app"]}>
        <Routes>
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<p>dashboard page</p>} />
            <Route path="sessions" element={<p>sessions page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </LanguageProvider>,
  );
}

afterEach(() => {
  window.innerWidth = initialWidth;
  localStorage.clear();
});

describe("AppLayout", () => {
  it("reserves no sidebar margin on mobile and keeps navigation behind a named button", () => {
    renderAt(390);

    // jsdom has no stylesheet: every margin class must be behind a breakpoint.
    expect(screen.getByRole("main").className).not.toMatch(/(^|\s)ml-/);
    expect(screen.queryByRole("link", { name: "Sessions" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Menu" })).getByRole("link", { name: "Sessions" }));

    expect(screen.getByText("sessions page")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("names every control of the collapsed icon rail", () => {
    renderAt(800);

    const rail = screen.getByRole("complementary");
    for (const control of [...within(rail).getAllByRole("link"), ...within(rail).getAllByRole("button")]) {
      expect(control).toHaveAccessibleName();
    }
    expect(within(rail).getByRole("button", { name: "Log out" })).toBeInTheDocument();

    fireEvent.click(within(rail).getByRole("button", { name: "Expand sidebar" }));
    expect(within(rail).getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });
});
