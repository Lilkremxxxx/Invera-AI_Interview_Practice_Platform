import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { isLowEndDevice, motionTokens, revealVariants, shouldAnimate, springs, useRevealVariants } from "../lib/motion";

const originalMatchMedia = window.matchMedia;

function mockReducedMotion(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  return (next: boolean) => {
    matches = next;
    listeners.forEach((listener) => listener());
  };
}

function mockDevice(hardwareConcurrency: number | undefined, deviceMemory: number | undefined) {
  vi.stubGlobal("navigator", { hardwareConcurrency, deviceMemory });
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.matchMedia = originalMatchMedia;
});

describe("shouldAnimate", () => {
  it("runs on a capable device without a preference", () => {
    mockDevice(8, 8);
    expect(shouldAnimate()).toBe(true);
  });

  it("is off when the user prefers reduced motion, even for essential motion", () => {
    mockDevice(8, 8);
    mockReducedMotion(true);
    expect(shouldAnimate()).toBe(false);
    expect(shouldAnimate({ essential: true })).toBe(false);
  });

  it("keeps only essential motion on a weak device", () => {
    mockDevice(2, 8);
    expect(shouldAnimate()).toBe(false);
    expect(shouldAnimate({ essential: true })).toBe(true);
  });

  it("is off where there is no browser", () => {
    vi.stubGlobal("window", undefined);
    expect(shouldAnimate()).toBe(false);
  });
});

describe("isLowEndDevice", () => {
  it.each([
    [2, 8, true],
    [8, 2, true],
    [4, 4, false],
    // Safari and Firefox do not report memory.
    [8, undefined, false],
    [undefined, undefined, false],
  ])("cores %s, memory %s -> %s", (cores, memory, expected) => {
    mockDevice(cores, memory);
    expect(isLowEndDevice()).toBe(expected);
  });
});

describe("reveal variants", () => {
  it("moves and fades by default", () => {
    expect(revealVariants(false).hidden).toEqual({ opacity: 0, y: motionTokens.distance.md });
  });

  it("only fades, for at most 0.2 s, with reduced motion", () => {
    for (const variant of Object.values(revealVariants(true, motionTokens.distance.xl))) {
      const { transition, ...animated } = variant as { transition?: { duration: number } };
      expect(Object.keys(animated)).toEqual(["opacity"]);
      if (transition) expect(transition.duration).toBeLessThanOrEqual(0.2);
    }
  });

  it("follows the preference while mounted", () => {
    const setReduced = mockReducedMotion(false);
    const { result } = renderHook(() => useRevealVariants());
    expect(result.current.hidden).toHaveProperty("y");
    act(() => setReduced(true));
    expect(result.current.hidden).not.toHaveProperty("y");
  });
});

it("has five named springs", () => {
  expect(Object.keys(springs)).toHaveLength(5);
});
