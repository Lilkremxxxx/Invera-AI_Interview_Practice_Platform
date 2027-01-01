import type { FramingState, TelemetryLanguage } from './types';

const FILLERS: Record<TelemetryLanguage, string[]> = {
  vi: ['ừm', 'à', 'thì', 'là', 'kiểu', 'ờ', 'dạ'],
  en: ['uh', 'um', 'like', 'actually', 'basically'],
};
// Only phrases without a word from the list above: "kiểu như" already counts as "kiểu".
const FILLER_PHRASE: Partial<Record<TelemetryLanguage, RegExp>> = { en: /you know/g };

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

export const wordsPerMinute = (wordCount: number, seconds: number) =>
  seconds > 0 ? Math.round((wordCount / seconds) * 60) : 0;

export function countFillerWords(text: string, language: TelemetryLanguage): number {
  const fillers = FILLERS[language];
  const lower = text.toLowerCase();
  let count = 0;
  lower.split(/\s+/).filter(Boolean).forEach((w) => {
    const clean = w.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, "");
    if (fillers.includes(clean)) {
      count++;
    }
  });
  const phrase = FILLER_PHRASE[language];
  return count + ((phrase && lower.match(phrase)?.length) ?? 0);
}

export interface LiveSignals {
  eyeContactOk: boolean;
  postureOk: boolean;
  smileDetected: boolean;
  hasTranscript: boolean;
  speechWpm: number;
  fillerCount: number;
}

/** Live confidence shown in the HUD. The score sent to the backend is computed in summary.ts, with other weights. */
export function liveConfidence({
  eyeContactOk, postureOk, smileDetected, hasTranscript, speechWpm, fillerCount,
}: LiveSignals): number {
  // Eye Contact (20%), Posture (15%), Smile (10%), Speech Speed (20%), Fillers (20%)
  let score = 0;
  score += (eyeContactOk ? 20 : 4);
  score += (postureOk ? 15 : 4);
  score += (smileDetected ? 10 : 2);

  if (hasTranscript) {
    if (speechWpm >= 90 && speechWpm <= 140) {
      score += 20;
    } else if ((speechWpm >= 70 && speechWpm < 90) || (speechWpm > 140 && speechWpm <= 165)) {
      score += 12;
    } else if (speechWpm > 0) {
      score += 4;
    }

    score += Math.max(0, 20 - fillerCount * 3);
  }

  return Math.min(100, score);
}

export interface CoachingInput {
  framingState: FramingState;
  eyeContactOk: boolean;
  postureOk: boolean;
  hasTranscript: boolean;
  recordingSeconds: number;
  speechWpm: number;
}

/**
 * The single hint to show. Priorities: 1. Framing -> 2. Eye Contact -> 3. Posture -> 4. Speech speed.
 * CoachingBadge picks its colour by matching words in these strings.
 */
export function coachingMessageFor(
  { framingState, eyeContactOk, postureOk, hasTranscript, recordingSeconds, speechWpm }: CoachingInput,
  language: TelemetryLanguage,
): string {
  if (framingState === 'missing') return language === 'vi' ? 'Không thấy mặt bạn' : 'Face not detected';
  if (framingState === 'too-dark') return language === 'vi' ? 'Hãy tăng độ sáng phòng' : 'Increase room lighting';
  if (framingState === 'too-close') return language === 'vi' ? 'Ngồi xa camera một chút' : 'Sit a bit farther';
  if (framingState === 'too-far') return language === 'vi' ? 'Ngồi gần camera một chút' : 'Sit a bit closer';
  if (framingState === 'off-center') return language === 'vi' ? 'Ngồi giữa khung hình' : 'Center your face';
  if (!eyeContactOk) return language === 'vi' ? 'Hãy nhìn vào camera' : 'Look at the camera';
  if (!postureOk) return language === 'vi' ? 'Ngồi thẳng lưng' : 'Sit up straight';
  if (hasTranscript && recordingSeconds > 8) {
    if (speechWpm > 155) return language === 'vi' ? 'Nói chậm lại một chút' : 'Speak slower 🗣️';
    if (speechWpm > 0 && speechWpm < 85) return language === 'vi' ? 'Nói nhanh hơn hoặc rõ hơn' : 'Speak a bit faster 🗣️';
    return language === 'vi' ? 'Tốc độ nói rất tốt' : 'Good pace!';
  }
  return language === 'vi' ? 'Đang theo dõi phỏng vấn...' : 'Analyzing presentation...';
}
