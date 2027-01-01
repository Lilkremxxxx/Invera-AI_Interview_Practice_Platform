import { useEffect, useRef, useState } from 'react';

import type { RoomLanguage } from './copy';

// The same base as lib/api.ts. A media element follows the redirect and streams, so the clip is not fetched there.
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface UseQuestionAudioOptions {
  sessionId: string;
  questionId: number | undefined;
  text: string;
  language: RoomLanguage;
}

/** Reads the question aloud: the prepared clip, or else a voice of this device. Only ever on request. */
export function useQuestionAudio({ sessionId, questionId, text, language }: UseQuestionAudioOptions) {
  const [status, setStatus] = useState<'idle' | 'starting' | 'playing' | 'unavailable'>('idle');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Raised by every start and stop, so that a clip that loads too late stays silent.
  const requestRef = useRef(0);
  const questionWithoutClipRef = useRef<number>();

  const stop = () => {
    requestRef.current += 1;
    audioRef.current?.pause();
    audioRef.current = null;
    window.speechSynthesis?.cancel();
    setStatus('idle');
  };

  const speak = () => {
    const request = requestRef.current;
    const ifCurrent = (action: () => void) => () => { if (request === requestRef.current) action(); };
    const fail = () => {
      questionWithoutClipRef.current = undefined; // the next try may find the clip
      setStatus('unavailable');
    };
    // Only voices on this device: a remote one would send a question written from the user's CV to the browser vendor.
    const voice = window.speechSynthesis?.getVoices()
      .find(({ lang, localService }) => localService && lang.toLowerCase().startsWith(language));
    if (!voice) return fail();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onstart = ifCurrent(() => setStatus('playing'));
    utterance.onend = ifCurrent(() => setStatus('idle'));
    // Not allowed: Safari wants speech to start inside the click. The next click does.
    utterance.onerror = ({ error }) => ifCurrent(() => (error === 'not-allowed' ? setStatus('idle') : fail()))();
    window.speechSynthesis.speak(utterance);
  };

  const play = async () => {
    stop();
    setStatus('starting');
    if (questionWithoutClipRef.current === questionId) return speak();

    const request = requestRef.current;
    const audio = new Audio(`${API_BASE}/sessions/${sessionId}/questions/${questionId}/audio`);
    audioRef.current = audio;
    try {
      await audio.play();
      if (request !== requestRef.current) return;
      setStatus('playing');
      audio.onended = stop;
      audio.onerror = stop;
    } catch {
      // Expected: questions written from a CV never have a clip.
      if (request !== requestRef.current) return;
      questionWithoutClipRef.current = questionId;
      speak();
    }
  };

  useEffect(() => {
    window.speechSynthesis?.getVoices(); // the list loads on the first call and is empty until then
    return stop;
  }, [questionId]);

  return { status, play, stop };
}
