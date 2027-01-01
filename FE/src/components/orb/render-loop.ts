/** Calls `draw` with the seconds since the last frame, only while the orb is on screen in a visible tab. */
export function createRenderLoop(draw: (seconds: number) => void) {
  let onScreen = false;
  let frame = 0;
  // An object field: writing a fractional number to a captured variable allocates.
  const clock = { last: 0.5 };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // A frame can carry a timestamp from just before the loop was resumed.
    draw(Math.max(now - clock.last, 0) / 1000);
    clock.last = now;
  };

  const sync = () => {
    const run = onScreen && !document.hidden;
    if (run && !frame) {
      clock.last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  document.addEventListener("visibilitychange", sync);

  return {
    setOnScreen(next: boolean) {
      onScreen = next;
      sync();
    },
    dispose() {
      document.removeEventListener("visibilitychange", sync);
      onScreen = false;
      sync();
    },
  };
}
