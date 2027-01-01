import { useMemo, useSyncExternalStore } from "react";
import type { Transition, Variants } from "motion/react";

/**
 * Shared motion vocabulary. Animate only `transform` and `opacity`, and take every number from here.
 * Times are in seconds and match the Tailwind animations the app already uses.
 */
export const motionTokens = {
  duration: {
    instant: 0.1,
    fast: 0.2,
    normal: 0.3,
    slow: 0.5,
    /** One cycle of a repeating signal, e.g. a pulse. */
    pulse: 1.5,
    /** One cycle of calm background motion. */
    ambient: 4,
  },
  easing: {
    enter: [0, 0, 0.2, 1],
    exit: [0.4, 0, 1, 1],
    move: [0.4, 0, 0.2, 1],
    loop: [0.4, 0, 0.6, 1],
  },
  /** Pixels. */
  distance: { xs: 4, sm: 8, md: 16, lg: 24, xl: 48 },
  scale: { press: 0.95, subtle: 0.98, pop: 1.04 },
} satisfies {
  duration: Record<string, number>;
  easing: Record<string, [number, number, number, number]>;
  distance: Record<string, number>;
  scale: Record<string, number>;
};

export const springs = {
  /** Buttons, chips, navigation. */
  snappy: { type: "spring", stiffness: 300, damping: 30 },
  /** Cards, panels, dialogs. */
  gentle: { type: "spring", stiffness: 120, damping: 20 },
  /** Rare playful moments. */
  bouncy: { type: "spring", stiffness: 400, damping: 12 },
  /** Tooltips, popovers, menus. */
  instant: { type: "spring", stiffness: 600, damping: 40 },
  /** After a drag ends. */
  release: { type: "spring", stiffness: 200, damping: 20 },
} satisfies Record<string, Transition>;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia(REDUCED_MOTION).matches;
}

// shortcut: uncalibrated cut-off from core count and memory, replace once real devices have been measured.
export function isLowEndDevice() {
  if (typeof navigator === "undefined") return false;
  const { hardwareConcurrency = Infinity, deviceMemory = Infinity } = navigator as Navigator & { deviceMemory?: number };
  return hardwareConcurrency <= 2 || deviceMemory <= 2;
}

/** The single gate for starting an animation. Essential motion communicates state and survives on weak devices. */
export function shouldAnimate({ essential = false } = {}) {
  if (typeof window === "undefined" || prefersReducedMotion()) return false;
  return essential || !isLowEndDevice();
}

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Unlike `useReducedMotion` from motion/react, this re-renders when the preference changes. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion, () => false);
}

/** `hidden` -> `visible` -> `exit` for an element that appears. Reduced motion keeps only a short fade. */
export function revealVariants(reduced: boolean, distance: number = motionTokens.distance.md): Variants {
  const { duration, easing } = motionTokens;
  if (reduced) {
    const transition = { duration: duration.fast };
    return { hidden: { opacity: 0 }, visible: { opacity: 1, transition }, exit: { opacity: 0, transition } };
  }
  return {
    hidden: { opacity: 0, y: distance },
    visible: { opacity: 1, y: 0, transition: { duration: duration.normal, ease: easing.enter } },
    exit: { opacity: 0, y: -distance, transition: { duration: duration.fast, ease: easing.exit } },
  };
}

export function useRevealVariants(distance?: number) {
  const reduced = usePrefersReducedMotion();
  return useMemo(() => revealVariants(reduced, distance), [reduced, distance]);
}
