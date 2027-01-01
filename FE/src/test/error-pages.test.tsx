import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { ErrorBoundary } from "@/components/layout/ErrorBoundary";
import { LanguageProvider } from "@/contexts/LanguageContext";
import NotFound from "@/pages/NotFound";

const Broken = () => {
  throw new Error("broken");
};

describe.each([
  ["vi", "Không tìm thấy trang này", "Tải lại trang"],
  ["en", "Page not found", "Reload the page"],
])("error pages in %s", (language, notFound, reload) => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = "";
    vi.restoreAllMocks();
  });

  it("says that the page does not exist", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("invera-language", language);
    render(<LanguageProvider><MemoryRouter><NotFound /></MemoryRouter></LanguageProvider>);
    expect(screen.getByText(notFound)).toBeInTheDocument();
  });

  it("says that the app broke", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    document.documentElement.lang = language;
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByRole("button", { name: reload })).toBeInTheDocument();
  });
});
