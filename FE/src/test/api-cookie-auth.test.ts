import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, authApi, sessionsApi } from "@/lib/api";

const store: Record<string, string> = { invera_token: "legacy-jwt" };

describe("cookie-based auth in api client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        getItem: vi.fn((k: string) => store[k] ?? null),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      },
      writable: true,
    });
  });

  it("sends credentials and no Authorization header even if a legacy token exists", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "1" }), { status: 200 }));
    await authApi.me();
    const init = fetchSpy.mock.calls[0][1] as RequestInit;
    expect(init.credentials).toBe("include");
    expect(init.headers as Record<string, string>).not.toHaveProperty("Authorization");
  });

  const stubLocation = () => {
    const loc = { href: "/start" };
    vi.stubGlobal("location", loc);
    return loc;
  };
  const unauthorized = () =>
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ detail: "no" }), { status: 401 }),
    );

  it("redirects to /login on 401 from other endpoints", async () => {
    const loc = stubLocation();
    unauthorized();
    await expect(sessionsApi.downloadDocx("s1")).rejects.toThrow();
    expect(loc.href).toBe("/login");
    loc.href = "/start";
    await expect(authApi.forgotPassword("a@b.c")).rejects.toThrow();
    expect(loc.href).toBe("/login");
    vi.unstubAllGlobals();
  });

  it("does not redirect on /auth/login 401 so the error message shows", async () => {
    const loc = stubLocation();
    unauthorized();
    await expect(authApi.login("a@b.c", "x")).rejects.toMatchObject({ status: 401 });
    expect(loc.href).toBe("/start");
    vi.unstubAllGlobals();
  });

  it("rejects /auth/me 401 with ApiError and does not redirect", async () => {
    const loc = stubLocation();
    unauthorized();
    await expect(authApi.me()).rejects.toMatchObject({ status: 401 });
    await expect(authApi.me()).rejects.toBeInstanceOf(ApiError);
    expect(loc.href).toBe("/start");
    vi.unstubAllGlobals();
  });

  it("downloadDocx sends credentials", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(new Blob(["x"]), { status: 200 }));
    await sessionsApi.downloadDocx("s1");
    expect((fetchSpy.mock.calls[0][1] as RequestInit).credentials).toBe("include");
  });

  it("live agent socket url carries no token", () => {
    const urls: string[] = [];
    vi.stubGlobal(
      "WebSocket",
      class {
        constructor(url: string) {
          urls.push(url);
        }
      },
    );
    sessionsApi.createLiveAgentSocket("s1");
    expect(urls).toHaveLength(1);
    expect(urls[0]).not.toContain("token=");
    vi.unstubAllGlobals();
  });

  it("logout posts to /auth/logout", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await authApi.logout();
    expect(fetchSpy.mock.calls[0][0]).toBe("/api/auth/logout");
    expect((fetchSpy.mock.calls[0][1] as RequestInit).method).toBe("POST");
  });
});
