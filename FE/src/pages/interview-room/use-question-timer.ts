import { useEffect, useRef, useState } from 'react';

import type { SessionDetail } from '@/lib/api';

const QUESTION_TIME_LIMIT_SECONDS = 300;

interface UseQuestionTimerOptions {
  id: string | undefined;
  session: SessionDetail | null;
  currentQuestion: number;
  /** Called once when the time for the question runs out. */
  onTimeUp: () => void;
}

/** Five-minute countdown for each question. */
export function useQuestionTimer({
  id, session, currentQuestion, onTimeUp,
}: UseQuestionTimerOptions) {
  const [hasTimedOut, setHasTimedOut] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [questionTurnStartedAt, setQuestionTurnStartedAt] = useState<number | null>(null);
  const timeoutHandledRef = useRef(false);

  const startTurn = () => {
    setQuestionTurnStartedAt(Date.now());
    setRemainingSeconds(QUESTION_TIME_LIMIT_SECONDS);
    timeoutHandledRef.current = false;
  };

  const clearTurn = () => {
    setQuestionTurnStartedAt(null);
    setRemainingSeconds(null);
  };

  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    startTurn();
  }, [currentQuestion, session?.id, session?.status]);

  useEffect(() => {
    if (session?.status !== 'IN_PROGRESS') {
      setRemainingSeconds(null);
      return;
    }

    if (questionTurnStartedAt == null) {
      setRemainingSeconds(null);
      return;
    }

    timeoutHandledRef.current = false;
    const deadlineMs = questionTurnStartedAt + QUESTION_TIME_LIMIT_SECONDS * 1000;
    const updateRemaining = () => {
      const seconds = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(seconds);
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [questionTurnStartedAt, session?.status]);

  // onTimeUp is a new function on every render, so this check runs after each one.
  useEffect(() => {
    if (!id || !session || session.status !== 'IN_PROGRESS') return;
    if (remainingSeconds === null || remainingSeconds > 0 || timeoutHandledRef.current) return;
    if (questionTurnStartedAt === null) return;

    timeoutHandledRef.current = true;
    setHasTimedOut(true);
    onTimeUp();
  }, [onTimeUp, id, remainingSeconds, session, questionTurnStartedAt]);

  return {
    remainingSeconds,
    hasTimedOut,
    setHasTimedOut,
    isTimeUp: questionTurnStartedAt !== null && remainingSeconds === 0,
    startTurn,
    clearTurn,
  };
}

export type QuestionTimer = ReturnType<typeof useQuestionTimer>;
