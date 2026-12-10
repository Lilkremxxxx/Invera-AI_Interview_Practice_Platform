import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuthContext } from "../contexts/AuthContext";
import { TOKEN_KEY, authApi } from "../lib/api";

vi.mock("../lib/api", () => {
  return {
    TOKEN_KEY: "invera_token",
    authApi: {
      me: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
    },
  };
});

function Consumer() {
  const { user, loading, logout } = useAuthContext();
  return (
    <div>
      <button onClick={logout}>logout</button>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="email">{user?.email ?? "none"}</span>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authApi.me).mockResolvedValue({
      id: "user-1",
      email: "hello@example.com",
      created_at: "2026-05-05T00:00:00Z",
      is_admin: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not poll auth/me on an interval after login state is loaded", async () => {
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("email").textContent).toBe("hello@example.com");
    });

    vi.mocked(authApi.me).mockClear();

    await new Promise((resolve) => {
      window.setTimeout(resolve, 75);
    });

    expect(authApi.me).not.toHaveBeenCalled();
  });

  it("removes the legacy invera_token on mount", async () => {
    const removeItem = vi.fn();
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem },
      writable: true,
    });
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));
    expect(removeItem).toHaveBeenCalledWith(TOKEN_KEY);
  });

  it("treats a 401 from auth/me as no user and stops loading", async () => {
    vi.mocked(authApi.me).mockRejectedValue(Object.assign(new Error("401"), { status: 401 }));
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));
    expect(screen.getByTestId("email").textContent).toBe("none");
  });

  it("calls authApi.logout on logout", async () => {
    vi.mocked(authApi.logout).mockResolvedValue({ ok: true });
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));
    act(() => screen.getByText("logout").click());
    await waitFor(() => expect(authApi.logout).toHaveBeenCalledTimes(1));
  });

  it("clears the user when another tab removes the user cache (logout)", async () => {
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("email").textContent).toBe("hello@example.com"));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "invera_user_cache", newValue: null }));
    });
    await waitFor(() => expect(screen.getByTestId("email").textContent).toBe("none"));
  });

  it("removes the user cache synchronously before leaving on logout", async () => {
    const removeItem = vi.fn();
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem },
      writable: true,
    });
    vi.mocked(authApi.logout).mockResolvedValue({ ok: true });
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));
    removeItem.mockClear();
    act(() => screen.getByText("logout").click());
    await waitFor(() => expect(removeItem).toHaveBeenCalledWith("invera_user_cache"));
  });
});
