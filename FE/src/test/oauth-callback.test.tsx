import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { OAuthCallback } from "../pages/OAuthCallback";

const mocks = vi.hoisted(() => ({
  refreshUser: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ refreshUser: mocks.refreshUser }),
}));
vi.mock("@/hooks/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}));
vi.mock("react-router-dom", async () => ({
  ...(await vi.importActual<object>("react-router-dom")),
  useNavigate: () => mocks.navigate,
}));

const renderAt = (hash = "") => {
  window.location.hash = hash;
  render(<MemoryRouter><OAuthCallback /></MemoryRouter>);
};

describe("OAuthCallback", () => {
  beforeEach(() => vi.clearAllMocks());

  it("toasts success and goes to /app when refreshUser returns a user", async () => {
    mocks.refreshUser.mockResolvedValue({ is_admin: false });
    renderAt();
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/app", { replace: true }));
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(mocks.toast.mock.calls[0][0].variant).toBeUndefined();
  });

  it("shows a destructive toast and goes to /login when refreshUser returns null", async () => {
    mocks.refreshUser.mockResolvedValue(null);
    renderAt();
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login", { replace: true }));
    expect(mocks.toast.mock.calls[0][0].variant).toBe("destructive");
  });

  it("ignores a #token fragment and follows refreshUser", async () => {
    mocks.refreshUser.mockResolvedValue(null);
    renderAt("#token=abc");
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login", { replace: true }));
    expect(mocks.refreshUser).toHaveBeenCalledTimes(1);
  });
});
