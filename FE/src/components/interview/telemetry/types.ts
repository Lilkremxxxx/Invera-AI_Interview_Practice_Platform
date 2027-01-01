export interface TelemetryData {
  gazeRatio: number;      // Ratio of time looking at screen (0.0 to 1.0)
  smileRatio: number;     // Ratio of time smiling (0.0 to 1.0)
  slouchRatio: number;    // Ratio of time slouching (0.0 to 1.0)
  handGestures: number;   // Number of hand gestures detected
  fidgetRatio: number;    // Ratio of time fidgeting/shaking (0.0 to 1.0)
  happyRatio?: number;     // Ratio of time feeling happy (0.0 to 1.0)
  stressedRatio?: number;  // Ratio of time feeling stressed (0.0 to 1.0)
  neutralRatio?: number;   // Ratio of time feeling neutral (0.0 to 1.0)
  surprisedRatio?: number; // Ratio of time feeling surprised (0.0 to 1.0)
  // Verbal delivery metrics:
  speakingPace?: number;       // Words per minute (WPM)
  fillerWordsCount?: number;   // Total filler words detected
  longPausesCount?: number;    // Total pauses > 3s
  bodyPostureScore?: number;   // Percentage of time posture was OK (0.0 to 1.0)
  presentationConfidence?: number; // Confidence score (0 to 100)
  // New non-verbal metrics for backend evaluation
  blinkRatio?: number;         // Blink frames / total frames (excessive = nervousness)
  avgHeadYaw?: number;         // Average absolute head yaw (> 3 = looking away often)
  avgTensionScore?: number;    // Average tension composite (0.0-1.0, high = stressed)
  recordingDurationSec?: number; // Total recording duration in seconds (for WPM recalculation on backend)
}

export type TelemetryLanguage = 'vi' | 'en';
export type Emotion = 'neutral' | 'happy' | 'surprised' | 'stressed';
/** `loading` is the analysis models, which come before the camera. */
export type CameraStatus = 'loading' | 'opening' | 'ready' | 'off' | 'blocked' | 'failed';
export type FramingState ='ok' | 'too-close' | 'too-far' | 'off-center' | 'too-dark' | 'missing';

/** What one analysed video frame contributes to the final telemetry. */
export interface TelemetryFrame {
  gaze: boolean;
  smile: boolean;
  slouch: boolean;
  shoulderPos: { x: number; y: number };
  emotion: Emotion;
  isBlinking: boolean;     // blink detected this frame
  headYaw: number;         // head rotation (> 8 = looking away)
  tensionScore: number;    // 0.0-1.0 composite tension
}

/** Delivery numbers derived from the transcript while recording. */
export interface SpeechStats {
  speechWpm: number;
  fillerCount: number;
  pauseCount: number;
}
