import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { OAuthCallback } from "../pages/OAuthCallback";

const mocks = vi.hoisted(() => ({
  loginWithToken: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ loginWithToken: mocks.loginWithToken }),
}));
vi.mock("@/hooks/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}));
vi.mock("react-router-dom", async () => ({
  ...(await vi.importActual<object>("react-router-dom")),
  useNavigate: () => mocks.navigate,
}));

const renderAt = (hash: string) => {
  window.location.hash = hash;
  render(<MemoryRouter><OAuthCallback /></MemoryRouter>);
};

describe("OAuthCallback", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reads the token from the URL fragment and toasts after login resolves", async () => {
    mocks.loginWithToken.mockResolvedValue({ is_admin: false });
    renderAt("#token=abc");
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/app", { replace: true }));
    expect(mocks.loginWithToken).toHaveBeenCalledWith("abc");
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(mocks.toast.mock.calls[0][0].variant).toBeUndefined();
  });

  it("goes to /login without a success toast when loginWithToken rejects", async () => {
    mocks.loginWithToken.mockRejectedValue(new Error("bad"));
    renderAt("#token=abc");
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login", { replace: true }));
    expect(mocks.toast).not.toHaveBeenCalled();
  });
});

describe("OAuthCallback without token", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a destructive toast and redirects to /login when the fragment has no token", async () => {
    renderAt("");
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login", { replace: true }));
    expect(mocks.loginWithToken).not.toHaveBeenCalled();
    expect(mocks.toast.mock.calls[0][0].variant).toBe("destructive");
  });

  it("ignores a token passed in the query string", async () => {
    window.history.pushState({}, "", "/?token=abc");
    renderAt("");
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login", { replace: true }));
    expect(mocks.loginWithToken).not.toHaveBeenCalled();
    window.history.pushState({}, "", "/");
  });
});
