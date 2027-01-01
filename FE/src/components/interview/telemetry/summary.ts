import type { SpeechStats, TelemetryData, TelemetryFrame } from './types';

/** Folds the analysed frames and the speech numbers into the payload the backend scores. */
export function summarizeTelemetry(
  history: TelemetryFrame[],
  { speechWpm, fillerCount, pauseCount }: SpeechStats,
  handGestures: number,
  recordingDurationSec: number,
): TelemetryData {
  const totalFrames = history.length;

  let gazeCount = 0;
  let smileCount = 0;
  let slouchCount = 0;
  let happyCount = 0;
  let stressedCount = 0;
  let surprisedCount = 0;
  let neutralCount = 0;
  // New metrics accumulators
  let blinkCount = 0;
  let headYawSum = 0;
  let tensionSum = 0;

  history.forEach((frame) => {
    if (frame.gaze) gazeCount++;
    if (frame.smile) smileCount++;
    if (frame.slouch) slouchCount++;
    if (frame.emotion === 'happy') happyCount++;
    else if (frame.emotion === 'stressed') stressedCount++;
    else if (frame.emotion === 'surprised') surprisedCount++;
    else if (frame.emotion === 'neutral') neutralCount++;
    // New metrics
    if (frame.isBlinking) blinkCount++;
    if (typeof frame.headYaw === 'number') headYawSum += Math.abs(frame.headYaw);
    if (typeof frame.tensionScore === 'number') tensionSum += frame.tensionScore;
  });

  let totalPositionDiff = 0;
  for (let i = 1; i < history.length; i++) {
    const pos1 = history[i].shoulderPos;
    const pos2 = history[i - 1].shoulderPos;
    totalPositionDiff += Math.sqrt(Math.pow(pos1.x - pos2.x, 2) + Math.pow(pos1.y - pos2.y, 2));
  }

  const finalGazeRatio = totalFrames ? Math.round((gazeCount / totalFrames) * 100) / 100 : 1.0;
  const finalPostureScore = totalFrames ? Math.round(((totalFrames - slouchCount) / totalFrames) * 100) / 100 : 1.0;

  const finalSmileRatio = totalFrames ? Math.round((smileCount / totalFrames) * 100) / 100 : 0.0;

  // Compute derived metrics for confidence
  const blinkRatio = totalFrames ? Math.min(blinkCount / totalFrames, 0.15) : 0; // (0-0.15)
  const avgHeadYaw = totalFrames ? headYawSum / totalFrames : 0;   // (0 ~ 15+)
  const avgTension = totalFrames ? tensionSum / totalFrames : 0;    // (0.0-1.0)

  // Confidence sub-scores (each contributing to weighted total)
  const gazeScore = finalGazeRatio * 20;           // 20% — eye contact
  const postureScore = finalPostureScore * 15;      // 15% — posture
  const smileScore = finalSmileRatio * 10;          // 10% — friendliness
  const blinkPenalty = Math.min(blinkRatio * 200, 8); // up to -8 penalty for excessive blinking
  const headMovePenalty = Math.min(Math.max(avgHeadYaw - 3, 0) * 1.5, 7); // up to -7
  const tensionPenalty = Math.min(avgTension * 12, 5); // up to -5 tension
  const nonVerbalScore = Math.max(0, gazeScore + postureScore + smileScore - blinkPenalty - headMovePenalty - tensionPenalty);

  // Speech scores
  let speechScore = 0;
  if (speechWpm >= 90 && speechWpm <= 140) {
    speechScore = 20;
  } else if ((speechWpm >= 70 && speechWpm < 90) || (speechWpm > 140 && speechWpm <= 165)) {
    speechScore = 12;
  } else if (speechWpm > 0) {
    speechScore = 5;
  }
  const fillerScore = Math.max(0, 20 - fillerCount * 3);
  const verbalScore = speechScore + fillerScore;

  let finalConfScore = Math.min(100, Math.round(nonVerbalScore + verbalScore));

  return {
    gazeRatio: finalGazeRatio,
    smileRatio: finalSmileRatio,
    slouchRatio: totalFrames ? Math.round((slouchCount / totalFrames) * 100) / 100 : 0.0,
    handGestures,
    // shortcut: 30 was 15 at 20 analyses a second; at 8 a second the same movement adds up to about half. Not calibrated on real people.
    fidgetRatio: totalFrames ? Math.round(Math.min(totalPositionDiff * 30, 100)) / 100 : 0.0,
    happyRatio: totalFrames ? Math.round((happyCount / totalFrames) * 100) / 100 : 0.0,
    stressedRatio: totalFrames ? Math.round((stressedCount / totalFrames) * 100) / 100 : 0.0,
    neutralRatio: totalFrames ? Math.round((neutralCount / totalFrames) * 100) / 100 : 1.0,
    surprisedRatio: totalFrames ? Math.round((surprisedCount / totalFrames) * 100) / 100 : 0.0,
    // Newly added fields:
    speakingPace: speechWpm,
    fillerWordsCount: fillerCount,
    longPausesCount: pauseCount,
    bodyPostureScore: finalPostureScore,
    presentationConfidence: Math.round(finalConfScore),
    // New non-verbal metrics for backend scoring
    blinkRatio: Math.round(blinkRatio * 100) / 100,
    avgHeadYaw: Math.round(avgHeadYaw * 10) / 10,
    avgTensionScore: Math.round(avgTension * 100) / 100,
    recordingDurationSec,
  };
}
