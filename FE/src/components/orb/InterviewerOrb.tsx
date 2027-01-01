import { useEffect, useRef, useState } from "react";

import { useLanguage } from "@/contexts/LanguageContext";
import { isLowEndDevice, motionTokens, usePrefersReducedMotion } from "@/lib/motion";
import type { createOrbScene } from "./orb-scene";
import { chooseOrbTier, type OrbTier } from "./orb-tier";
import { createRenderLoop } from "./render-loop";
import "./orb.css";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

interface InterviewerOrbProps {
  state: OrbState;
  /** Loudness from 0 to 1. A ref, read once per frame, so a new value never re-renders React. */
  level: { readonly current: number };
  /** Width and height in CSS pixels. */
  size: number;
  /** Who the orb stands for, used in the announcement. Defaults to the translated "Interviewer". */
  label?: string;
  /** Announce state changes to screen readers; the orb itself is always hidden from them. */
  announce?: boolean;
  /** Skip detection, for demos and tests. WebGL still falls back when it is unavailable. */
  tier?: OrbTier;
}

const CSS_LEVEL_SCALE = motionTokens.scale.pop - 1;

const faceTiming = {
  "--orb-pulse": `${motionTokens.duration.pulse}s`,
  "--orb-ambient": `${motionTokens.duration.ambient}s`,
} as React.CSSProperties;

export function InterviewerOrb({ state, level, size, label, announce = false, tier: forcedTier }: InterviewerOrbProps) {
  const { t } = useLanguage();
  const reducedMotion = usePrefersReducedMotion();
  const [webgl, setWebgl] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ state, level, size });
  latest.current = { state, level, size };

  const detected = forcedTier ?? chooseOrbTier({ reducedMotion, lowEnd: isLowEndDevice(), webgl });
  const tier = detected === "webgl" && !webgl ? "css" : detected;

  useEffect(() => {
    if (tier === "static") return;
    const host = hostRef.current;
    const face = faceRef.current;
    let scene: ReturnType<typeof createOrbScene> | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let disposed = false;
    let shownLoudness = 0;

    const loop = createRenderLoop((seconds) => {
      const { state, level, size } = latest.current;
      const loudness = Math.min(Math.max(level.current, 0), 1);
      if (scene) {
        scene.draw(seconds, state, loudness, size);
      } else if (faceRef.current && loudness !== shownLoudness) {
        shownLoudness = loudness;
        faceRef.current.style.transform = `scale(${1 + CSS_LEVEL_SCALE * loudness})`;
      }
    });

    const fallBack = () => setWebgl(false);

    const startScene = async () => {
      canvas = document.createElement("canvas");
      // Asked for before the download: no context, or only a software one, means no three.js at all.
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: true,
      });
      if (!context) return fallBack();
      try {
        const module = await import("./orb-scene");
        if (disposed) return;
        scene = module.createOrbScene(context);
      } catch {
        return fallBack();
      }
      scene.readColors(host);
      canvas.addEventListener("webglcontextlost", fallBack);
      host.append(canvas);
      setSceneReady(true);
    };

    const observer = new IntersectionObserver((entries) => {
      const onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen && tier === "webgl" && !canvas) void startScene();
      loop.setOnScreen(onScreen);
    });
    observer.observe(host);

    const themeObserver = new MutationObserver(() => scene?.readColors(host));
    themeObserver.observe(document.documentElement, { attributeFilter: ["class"] });

    return () => {
      disposed = true;
      observer.disconnect();
      themeObserver.disconnect();
      loop.dispose();
      canvas?.removeEventListener("webglcontextlost", fallBack);
      canvas?.remove();
      scene?.dispose();
      // The same element becomes the static face, which must not stay scaled.
      face?.style.removeProperty("transform");
      setSceneReady(false);
    };
  }, [tier]);

  return (
    <div style={{ width: size, height: size }} className="relative shrink-0">
      <div ref={hostRef} aria-hidden="true" className="absolute inset-0">
        {!sceneReady && (
          <div ref={faceRef} className="orb-face" data-state={state} data-animated={tier === "static" ? undefined : ""} style={faceTiming} />
        )}
      </div>
      {announce && (
        <span role="status" className="sr-only">
          {`${label ?? t("orb", "label")}: ${t("orb", state)}`}
        </span>
      )}
    </div>
  );
}
