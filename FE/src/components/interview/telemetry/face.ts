import type { Emotion, FramingState } from './types';

/** Normalised MediaPipe point: 0.0-1.0 of the frame width and height. */
export interface Landmark {
  x: number;
  y: number;
  visibility?: number;
}

export interface Blendshape {
  categoryName: string;
  score: number;
}

const scoreOf = (blendshapes: Blendshape[], name: string) =>
  blendshapes.find((c) => c.categoryName === name)?.score || 0;

const averageOf = (blendshapes: Blendshape[], left: string, right: string) =>
  (scoreOf(blendshapes, left) + scoreOf(blendshapes, right)) / 2;

/** Smile, eye contact, emotion, blink and tension from the face blendshape scores. */
export function readExpression(blendshapes: Blendshape[]) {
  // Smile detection (threshold lowered from 0.25→0.08 for MediaPipe blendshape scores)
  const smile = averageOf(blendshapes, 'mouthSmileLeft', 'mouthSmileRight') > 0.08;

  // Gaze / Eye-Contact estimation
  const averageGazeOffset = (
    scoreOf(blendshapes, 'eyeLookInLeft') +
    scoreOf(blendshapes, 'eyeLookOutLeft') +
    scoreOf(blendshapes, 'eyeLookInRight') +
    scoreOf(blendshapes, 'eyeLookOutRight')
  ) / 4;
  const gaze = averageGazeOffset < 0.2;

  // Emotion Engine
  const avgEyeWide = averageOf(blendshapes, 'eyeWideLeft', 'eyeWideRight');
  const surprised = avgEyeWide > 0.3 || scoreOf(blendshapes, 'jawOpen') > 0.3;
  const avgBrowDown = averageOf(blendshapes, 'browDownLeft', 'browDownRight');
  const avgMouthFrown = averageOf(blendshapes, 'mouthFrownLeft', 'mouthFrownRight');
  const stressed = avgBrowDown > 0.25 || avgMouthFrown > 0.2;

  let emotion: Emotion = 'neutral';
  if (smile) {
    emotion = 'happy';
  } else if (surprised) {
    emotion = 'surprised';
  } else if (stressed) {
    emotion = 'stressed';
  }

  const isBlinking = scoreOf(blendshapes, 'eyeBlinkLeft') > 0.5 || scoreOf(blendshapes, 'eyeBlinkRight') > 0.5;

  const tensionScore = (
    avgBrowDown +
    averageOf(blendshapes, 'mouthPressLeft', 'mouthPressRight') +
    scoreOf(blendshapes, 'browInnerUp') +
    averageOf(blendshapes, 'noseSneerLeft', 'noseSneerRight')
  ) / 4;

  return { smile, gaze, emotion, isBlinking, tensionScore };
}

/** Rough head yaw. Landmarks: 1 = nose tip, 168 = nose bridge. Positive = looking right. */
export function estimateHeadYaw(landmarks: Landmark[]): number {
  const noseTip = landmarks[1];
  const noseBridge = landmarks[168];
  return noseTip && noseBridge ? (noseTip.x - noseBridge.x) * 100 : 0;
}

/** Face outline points: 10 = forehead, 152 = chin, 234 = left edge, 454 = right edge. */
export function getFaceOutline(landmarks: Landmark[]) {
  const forehead = landmarks[10];
  const chin = landmarks[152];
  const left = landmarks[234];
  const right = landmarks[454];
  return forehead && chin && left && right ? { forehead, chin, left, right } : null;
}

/** Mean luma of RGBA pixels, sampling every fourth pixel. */
export function averageBrightness(data: ArrayLike<number>): number {
  let colorSum = 0;
  let sampleCount = 0;
  for (let x = 0; x < data.length; x += 16) {
    colorSum += 0.299 * data[x] + 0.587 * data[x + 1] + 0.114 * data[x + 2];
    sampleCount++;
  }
  return sampleCount > 0 ? colorSum / sampleCount : 128;
}

export function classifyFraming(faceWidth: number, faceCenterX: number, isDark: boolean): FramingState {
  if (isDark) return 'too-dark';
  if (faceWidth > 0.42) return 'too-close';
  if (faceWidth < 0.08) return 'too-far';
  if (faceCenterX < 0.28 || faceCenterX > 0.72) return 'off-center';
  return 'ok';
}

/** Judges distance, centring and lighting of the face drawn on `ctx`. */
export function readFraming(ctx: CanvasRenderingContext2D, landmarks: Landmark[], w: number, h: number): FramingState {
  const outline = getFaceOutline(landmarks);
  if (!outline) return 'missing';
  const { forehead, chin, left, right } = outline;

  const faceX = Math.max(0, Math.floor(left.x * w));
  const faceY = Math.max(0, Math.floor(forehead.y * h));
  const faceW = Math.min(Math.floor((right.x - left.x) * w), w - faceX);
  const faceH = Math.min(Math.floor((chin.y - forehead.y) * h), h - faceY);

  let isDark = false;
  if (faceW > 5 && faceH > 5) {
    try {
      isDark = averageBrightness(ctx.getImageData(faceX, faceY, faceW, faceH).data) < 45;
    } catch (e) {}
  }

  return classifyFraming(Math.abs(right.x - left.x), (left.x + right.x) / 2, isDark);
}
