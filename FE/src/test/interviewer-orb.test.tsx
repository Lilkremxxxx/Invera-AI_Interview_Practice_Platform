import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InterviewerOrb } from "../components/orb/InterviewerOrb";
import { chooseOrbTier } from "../components/orb/orb-tier";
import { createRenderLoop } from "../components/orb/render-loop";
import { LanguageProvider } from "../contexts/LanguageContext";

const scene = { draw: vi.fn(), readColors: vi.fn(), dispose: vi.fn() };
const sceneModule = vi.hoisted(() => ({ loads: 0 }));
vi.mock("../components/orb/orb-scene", () => {
  sceneModule.loads += 1;
  return { createOrbScene: () => scene };
});

let frames: Map<number, FrameRequestCallback>;
let hidden = false;
let setOnScreen: (onScreen: boolean) => void;

function runFrame(time: number) {
  const due = [...frames.values()];
  frames.clear();
  due.forEach((callback) => callback(time));
}

function setHidden(next: boolean) {
  hidden = next;
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  frames = new Map();
  hidden = false;
  let nextId = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.spyOn(performance, "now").mockReturnValue(0);
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        setOnScreen = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    },
  );
  Object.values(scene).forEach((method) => method.mockClear());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("chooseOrbTier", () => {
  it.each([
    [{ reducedMotion: false, lowEnd: false, webgl: true }, "webgl"],
    [{ reducedMotion: false, lowEnd: true, webgl: true }, "css"],
    [{ reducedMotion: false, lowEnd: false, webgl: false }, "css"],
    [{ reducedMotion: true, lowEnd: false, webgl: true }, "static"],
    [{ reducedMotion: true, lowEnd: true, webgl: false }, "static"],
  ] as const)("%o -> %s", (device, tier) => {
    expect(chooseOrbTier(device)).toBe(tier);
  });
});

describe("createRenderLoop", () => {
  it("draws only while on screen in a visible tab", () => {
    const draw = vi.fn();
    const loop = createRenderLoop(draw);
    expect(frames.size).toBe(0);

    loop.setOnScreen(true);
    runFrame(16);
    expect(draw).toHaveBeenCalledTimes(1);

    setHidden(true);
    expect(frames.size).toBe(0);
    setHidden(false);
    expect(frames.size).toBe(1);

    loop.setOnScreen(false);
    expect(frames.size).toBe(0);
    setHidden(true);
    setHidden(false);
    expect(frames.size).toBe(0);
    loop.dispose();
  });

  it("does not jump after a pause", () => {
    const draw = vi.fn();
    const loop = createRenderLoop(draw);
    loop.setOnScreen(true);
    setHidden(true);
    vi.mocked(performance.now).mockReturnValue(60_000);
    setHidden(false);
    runFrame(60_016);
    expect(draw.mock.lastCall[0]).toBeCloseTo(0.016);
    loop.dispose();
  });

  it("stops for good when disposed", () => {
    const loop = createRenderLoop(vi.fn());
    loop.setOnScreen(true);
    loop.dispose();
    setHidden(true);
    setHidden(false);
    expect(frames.size).toBe(0);
  });
});

describe("InterviewerOrb", () => {
  const level = { current: 0.5 };
  const gl = { isContextLost: () => false } as unknown as WebGL2RenderingContext;

  function renderOrb(props: Partial<React.ComponentProps<typeof InterviewerOrb>> = {}) {
    localStorage.setItem("invera-language", "en");
    return render(
      <LanguageProvider>
        <InterviewerOrb state="listening" level={level} size={96} {...props} />
      </LanguageProvider>,
    );
  }

  const mockContext = (context: WebGL2RenderingContext | null) =>
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);

  it("falls back to CSS without requesting three.js when WebGL is unavailable", async () => {
    mockContext(null);
    const { container } = renderOrb();
    await act(async () => setOnScreen(true));
    expect(sceneModule.loads).toBe(0);
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector(".orb-face")).toHaveAttribute("data-animated");
  });

  it("loads the three.js scene only once the orb is on screen, then draws and cleans up", async () => {
    mockContext(gl);
    const { container, unmount } = renderOrb();
    await act(async () => setOnScreen(false));
    expect(sceneModule.loads).toBe(0);

    await act(async () => setOnScreen(true));
    await vi.waitFor(() => expect(container.querySelector("canvas")).not.toBeNull());
    expect(sceneModule.loads).toBe(1);

    level.current = 0.8;
    act(() => runFrame(16));
    expect(scene.draw).toHaveBeenLastCalledWith(expect.any(Number), "listening", 0.8, 96);

    unmount();
    expect(scene.dispose).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });

  it("falls back to CSS when the context is lost", async () => {
    mockContext(gl);
    const { container } = renderOrb();
    await act(async () => setOnScreen(true));
    await vi.waitFor(() => expect(container.querySelector("canvas")).not.toBeNull());
    act(() => void container.querySelector("canvas").dispatchEvent(new Event("webglcontextlost")));
    expect(scene.dispose).toHaveBeenCalledTimes(1);
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector(".orb-face")).not.toBeNull();
  });

  it("scales the CSS face with the level and resets it when motion is reduced", async () => {
    const orb = (tier: "css" | "static") => (
      <LanguageProvider>
        <InterviewerOrb state="speaking" level={level} size={96} tier={tier} />
      </LanguageProvider>
    );
    const { container, rerender } = render(orb("css"));
    act(() => setOnScreen(true));
    act(() => runFrame(16));
    const face = container.querySelector<HTMLElement>(".orb-face");
    expect(face.style.transform).toMatch(/^scale\(1\.0\d+\)$/);

    rerender(orb("static"));
    expect(container.querySelector<HTMLElement>(".orb-face").style.transform).toBe("");
  });

  it("stands still with reduced motion", () => {
    const getContext = mockContext(gl);
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation(
      (query) => ({ matches: query.includes("reduce"), addEventListener() {}, removeEventListener() {} }) as never,
    );
    const { container } = renderOrb();
    expect(container.querySelector(".orb-face")).not.toHaveAttribute("data-animated");
    expect(getContext).not.toHaveBeenCalled();
    matchMedia.mockRestore();
  });

  it("is hidden from assistive technology unless the parent asks for announcements", () => {
    const { container, unmount } = renderOrb({ tier: "static" });
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.querySelector(".orb-face").closest("[aria-hidden='true']")).not.toBeNull();
    unmount();

    renderOrb({ tier: "static", announce: true });
    expect(screen.getByRole("status")).toHaveTextContent("Interviewer: listening");
  });
});
