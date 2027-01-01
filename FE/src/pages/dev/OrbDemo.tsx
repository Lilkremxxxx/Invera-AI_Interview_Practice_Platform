import { useRef, useState } from "react";
import { motion } from "motion/react";

import { InterviewerOrb, type OrbState } from "@/components/orb/InterviewerOrb";
import type { OrbTier } from "@/components/orb/orb-tier";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { revealVariants, usePrefersReducedMotion } from "@/lib/motion";

const STATES: OrbState[] = ["idle", "listening", "thinking", "speaking"];
const SIZES = [96, 480];
// WebGL last, below the fold: three.js must not be requested before you scroll to it.
const TIERS: [OrbTier, string][] = [
  ["static", "Static (reduced motion)"],
  ["css", "CSS (weak device or no WebGL)"],
  ["webgl", "WebGL (three.js)"],
];

/** Development builds only, see App.tsx. */
export default function OrbDemo() {
  const level = useRef(0.5);
  const prefersReduced = usePrefersReducedMotion();
  const [forceReduced, setForceReduced] = useState(false);
  const [dark, setDark] = useState(false);
  const [state, setState] = useState<OrbState>("idle");
  const reduced = prefersReduced || forceReduced;

  const toggleTheme = (next: boolean) => {
    setDark(next);
    // ThemeProvider keeps guests on the light theme, so the demo sets the class itself.
    document.documentElement.classList.toggle("dark", next);
    document.documentElement.classList.toggle("light", !next);
  };

  return (
    <main className="min-h-screen bg-background p-6">
      <h1 className="text-2xl">Interviewer orb</h1>
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-b bg-background py-4">
        <Label className="flex w-56 items-center gap-3">
          Level
          <Slider aria-label="Level" min={0} max={1} step={0.01} defaultValue={[0.5]} onValueChange={([value]) => (level.current = value)} />
        </Label>
        <Label className="flex items-center gap-3">
          Dark <Switch checked={dark} onCheckedChange={toggleTheme} />
        </Label>
        <Label className="flex items-center gap-3">
          Reduced motion <Switch checked={reduced} disabled={prefersReduced} onCheckedChange={setForceReduced} />
        </Label>
      </div>

      {TIERS.filter(([tier]) => !reduced || tier === "static").map(([tier, title]) =>
        SIZES.map((size) => (
          <section key={tier + size} data-testid={`${tier}-${size}`} className="py-6">
            <h2 className="mb-4">
              {title}, {size} px
            </h2>
            <div className="flex flex-wrap gap-6 overflow-x-auto">
              {STATES.map((item) => (
                <figure key={item}>
                  <InterviewerOrb state={item} level={level} size={size} tier={tier} />
                  <figcaption className="mt-2 text-center text-sm">{item}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )),
      )}

      {/* The only orb here that detects its own tier. */}
      <section data-testid="auto" className="flex items-center gap-6 py-6">
        <InterviewerOrb state={state} level={level} size={96} announce tier={forceReduced ? "static" : undefined} />
        <div className="flex flex-wrap gap-2">
          {STATES.map((next) => (
            <button key={next} className="rounded-md border px-3 py-1" aria-pressed={state === next} onClick={() => setState(next)}>
              {next}
            </button>
          ))}
          <motion.p key={state} className="w-full" variants={revealVariants(reduced)} initial="hidden" animate="visible">
            {state}
          </motion.p>
        </div>
      </section>
    </main>
  );
}
