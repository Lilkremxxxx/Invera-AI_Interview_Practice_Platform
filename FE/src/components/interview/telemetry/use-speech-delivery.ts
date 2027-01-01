import { useEffect, useRef, useState } from 'react';

import { countFillerWords, countWords, wordsPerMinute } from './speech';
import type { SpeechStats, TelemetryLanguage } from './types';

interface UseSpeechDeliveryOptions {
  isRecording: boolean;
  answerText?: string;
  language: TelemetryLanguage;
}

/** Pace, filler words and long pauses, derived from the transcript text while recording. */
export function useSpeechDelivery({ isRecording, answerText, language }: UseSpeechDeliveryOptions) {
  const [speechWpm, setSpeechWpm] = useState(0);
  const [fillerCount, setFillerCount] = useState(0);
  const [pauseCount, setPauseCount] = useState(0);

  const lastSpeechTimeRef = useRef<number>(Date.now());
  const lastWordCountRef = useRef<number>(0);
  const recordingSecondsRef = useRef<number>(0);
  const recordingStartedAtRef = useRef<number>(0);
  const answerTextRef = useRef('');

  // Sync answerText to ref so the interval reads the latest value (fix stale closure → WPM always 0)
  useEffect(() => {
    answerTextRef.current = answerText || '';
  }, [answerText]);

  useEffect(() => {
    if (!isRecording) {
      recordingSecondsRef.current = 0;
      lastWordCountRef.current = 0;
      lastSpeechTimeRef.current = Date.now();
      setSpeechWpm(0);
      setFillerCount(0);
      setPauseCount(0);
      return;
    }

    recordingStartedAtRef.current = Date.now();

    const interval = setInterval(() => {
      recordingSecondsRef.current += 1;
      const wordCount = countWords(answerTextRef.current);

      if (wordCount === 0) {
        setSpeechWpm(0);
        lastWordCountRef.current = 0;
        lastSpeechTimeRef.current = Date.now();
        return;
      }

      setSpeechWpm(wordsPerMinute(wordCount, recordingSecondsRef.current));

      // Long pause logic
      const now = Date.now();
      if (wordCount === lastWordCountRef.current) {
        if (now - lastSpeechTimeRef.current >= 3500) {
          setPauseCount((prev) => prev + 1);
          lastSpeechTimeRef.current = now; // reset trigger
        }
      } else {
        lastWordCountRef.current = wordCount;
        lastSpeechTimeRef.current = now;
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording) return;
    setFillerCount(countFillerWords(answerText || '', language));
  }, [answerText, language, isRecording]);

  // The state above is back to 0 by the time the recorder's onstop reads the numbers, so keep the last ones.
  const statsRef = useRef<SpeechStats>({ speechWpm: 0, fillerCount: 0, pauseCount: 0 });
  useEffect(() => {
    if (isRecording) statsRef.current = { speechWpm, fillerCount, pauseCount };
  }, [isRecording, speechWpm, fillerCount, pauseCount]);

  // Read from the recorder's onstop, which comes after isRecording has turned false.
  const getRecordingDurationSec = () => Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000));

  return { speechWpm, fillerCount, statsRef, recordingSecondsRef, getRecordingDurationSec };
}
