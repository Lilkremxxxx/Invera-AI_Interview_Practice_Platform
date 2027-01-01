import { type RefObject, useEffect, useState } from 'react';

import { coachingMessageFor, liveConfidence } from './speech';
import type { FramingState, TelemetryLanguage } from './types';

interface UseLiveCoachingOptions {
  isRecording: boolean;
  language: TelemetryLanguage;
  answerText?: string;
  framingState: FramingState;
  eyeContactOk: boolean;
  postureOk: boolean;
  smileDetected: boolean;
  speechWpm: number;
  fillerCount: number;
  recordingSecondsRef: RefObject<number>;
}

/** The hint and the confidence percentage shown over the video while recording. */
export function useLiveCoaching({
  isRecording, language, answerText, framingState, eyeContactOk, postureOk, smileDetected,
  speechWpm, fillerCount, recordingSecondsRef,
}: UseLiveCoachingOptions) {
  const [coachingMessage, setCoachingMessage] = useState('');
  const [confidenceScore, setConfidenceScore] = useState(100);
  const hasTranscript = Boolean(answerText?.trim());

  // answerText is left out of the deps on purpose: the hint only changes with the signals below.
  useEffect(() => {
    setCoachingMessage(isRecording
      ? coachingMessageFor({
          framingState, eyeContactOk, postureOk, hasTranscript, recordingSeconds: recordingSecondsRef.current, speechWpm,
        }, language)
      : '');
  }, [isRecording, framingState, eyeContactOk, postureOk, speechWpm, language]);

  useEffect(() => {
    if (!isRecording) return;
    setConfidenceScore(liveConfidence({
      eyeContactOk, postureOk, smileDetected, hasTranscript, speechWpm, fillerCount,
    }));
  }, [answerText, eyeContactOk, postureOk, smileDetected, speechWpm, fillerCount, isRecording]);

  return { coachingMessage, confidenceScore, setConfidenceScore };
}
