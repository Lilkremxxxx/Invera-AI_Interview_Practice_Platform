export type OrbTier = "webgl" | "css" | "static";

interface OrbDevice {
  reducedMotion: boolean;
  lowEnd: boolean;
  /** False when a WebGL context cannot be created or was lost. */
  webgl: boolean;
}

export function chooseOrbTier({ reducedMotion, lowEnd, webgl }: OrbDevice): OrbTier {
  if (reducedMotion) return "static";
  return lowEnd || !webgl ? "css" : "webgl";
}
