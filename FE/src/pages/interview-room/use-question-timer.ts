import { useEffect, useRef, useState } from 'react';

import type { AnswerOut, SessionDetail } from '@/lib/api';

const QUESTION_TIME_LIMIT_SECONDS = 300;

export type QuestionTurn = 'answer' | 'followup';

interface UseQuestionTimerOptions {
  id: string | undefined;
  session: SessionDetail | null;
  currentQuestion: number;
  currentAnswer: AnswerOut | null;
  showFeedback: boolean;
  /** Called once when the time for the turn runs out. */
  onTimeUp: (turn: QuestionTurn) => void;
}

/** Five-minute countdown for the answer, and again for its follow-up question. */
export function useQuestionTimer({
  id, session, currentQuestion, currentAnswer, showFeedback, onTimeUp,
}: UseQuestionTimerOptions) {
  const [hasTimedOut, setHasTimedOut] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [questionTurnStartedAt, setQuestionTurnStartedAt] = useState<number | null>(null);
  const [questionTurnType, setQuestionTurnType] = useState<QuestionTurn | null>(null);
  const timeoutHandledRef = useRef(false);

  const startTurn = (turn: QuestionTurn) => {
    setQuestionTurnType(turn);
    setQuestionTurnStartedAt(Date.now());
    setRemainingSeconds(QUESTION_TIME_LIMIT_SECONDS);
    timeoutHandledRef.current = false;
  };

  const clearTurn = () => {
    setQuestionTurnType(null);
    setQuestionTurnStartedAt(null);
    setRemainingSeconds(null);
  };

  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    startTurn('answer');
  }, [currentQuestion, session?.id, session?.status]);

  useEffect(() => {
    if (!currentAnswer?.follow_up_question_text || currentAnswer.follow_up_answer_text || !showFeedback) return;
    if (questionTurnType === 'followup') return;
    startTurn('followup');
  }, [
    currentAnswer?.follow_up_answer_text,
    currentAnswer?.follow_up_question_text,
    questionTurnType,
    showFeedback,
  ]);

  useEffect(() => {
    if (session?.status !== 'IN_PROGRESS') {
      setRemainingSeconds(null);
      return;
    }

    if (questionTurnStartedAt == null || !questionTurnType) {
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
  }, [questionTurnStartedAt, questionTurnType, session?.status]);

  // onTimeUp is a new function on every render, so this check runs after each one.
  useEffect(() => {
    if (!id || !session || session.status !== 'IN_PROGRESS') return;
    if (remainingSeconds === null || remainingSeconds > 0 || timeoutHandledRef.current) return;
    if (questionTurnType === null) return;

    timeoutHandledRef.current = true;
    setHasTimedOut(true);
    onTimeUp(questionTurnType);
  }, [onTimeUp, id, remainingSeconds, session, questionTurnType]);

  return {
    remainingSeconds,
    questionTurnStartedAt,
    hasTimedOut,
    setHasTimedOut,
    isTimeUp: questionTurnType !== null && remainingSeconds === 0,
    startTurn,
    clearTurn,
  };
}

export type QuestionTimer = ReturnType<typeof useQuestionTimer>;
