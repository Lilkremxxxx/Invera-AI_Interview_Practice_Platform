import type { Landmark } from './face';

/** Shoulder line (11 = left, 12 = right): slouching when one side sits clearly lower. */
export function readShoulders(landmarks: Landmark[]) {
  const left = landmarks[11];
  const right = landmarks[12];
  if (!left || !right) return null;
  return {
    left,
    right,
    slouch: Math.abs(left.y - right.y) > 0.06,
    center: { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 },
  };
}

/** Wrists (15, 16) above the shoulders = gestures. */
export function areHandsRaised(landmarks: Landmark[]): boolean {
  const shoulderLevel = (landmarks[11]?.y + landmarks[12]?.y) / 2 || 0.5;
  return [landmarks[15], landmarks[16]].some(
    (wrist) => wrist && wrist.y < shoulderLevel && wrist.visibility > 0.5,
  );
}
