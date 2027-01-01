import { useEffect, useRef } from 'react';

import type { toast as toastFn } from '@/hooks/use-toast';
import { sessionsApi, type QuestionOut, type SessionDetail } from '@/lib/api';
import type { RoomCopy, RoomLanguage } from './copy';
import type { AnswerReview } from './use-answer-review';
import type { QuestionTimer } from './use-question-timer';

interface UseAnswerSubmissionOptions {
  id: string | undefined;
  session: SessionDetail | null;
  setSession: (session: SessionDetail) => void;
  question: QuestionOut | undefined;
  sessionLanguage: RoomLanguage;
  review: AnswerReview;
  timer: QuestionTimer;
  copy: RoomCopy;
  toast: typeof toastFn;
}

/** Sends the written answer and follow-up when time runs out, then polls until they are scored. */
export function useAnswerSubmission({
  id, session, setSession, question, sessionLanguage, review, timer, copy, toast,
}: UseAnswerSubmissionOptions) {
  const { currentAnswer, pendingQuestionId, showFeedback } = review;
  const questionStartedAt = timer.questionTurnStartedAt
    ? new Date(timer.questionTurnStartedAt).toISOString()
    : undefined;

  // A reply that lands after the room moved on must not touch the next question's timer or review state.
  const openQuestionIdRef = useRef(question?.id);
  useEffect(() => {
    openQuestionIdRef.current = question?.id;
  }, [question?.id]);

  const isInProgress = session?.status === 'IN_PROGRESS';

  // Must not depend on the session object: every poll stores a new one.
  useEffect(() => {
    if (!id || !showFeedback || pendingQuestionId == null || !isInProgress) {
      return;
    }

    let active = true;
    let timeoutId: number | undefined;

    const refreshCurrentAnswer = async () => {
      try {
        const refreshed = await sessionsApi.get(id);
        if (!active) return;
        setSession(refreshed);

        const latestAnswer = refreshed.answers.find((item) => item.question_id === pendingQuestionId);
        if (latestAnswer) review.setCurrentAnswer(latestAnswer);
      } catch {
        // Keep polling until the backend catches up.
      }
      if (active) timeoutId = window.setTimeout(refreshCurrentAnswer, 2000);
    };

    void refreshCurrentAnswer();

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [id, pendingQuestionId, isInProgress, showFeedback]);

  const showSubmitError = (err: unknown) => {
    toast({
      title: copy.submitError,
      description: err instanceof Error ? err.message : copy.retry,
      variant: 'destructive',
    });
  };

  const submitAnswer = async () => {
    if (!question || !id) return;

    try {
      const result = await sessionsApi.submitAnswer(id, {
        question_id: question.id,
        answer_text: review.answer,
        output_language: sessionLanguage,
        question_started_at: questionStartedAt,
      });
      if (openQuestionIdRef.current !== question.id) return;
      review.setCurrentAnswer(result);
      review.setPendingQuestionId(result.question_id);
      review.setFollowUpAnswer('');
      review.setShowFeedback(true);
      timer.clearTurn();
    } catch (err) {
      showSubmitError(err);
    }
  };

  const submitFollowUp = async () => {
    if (!id || !currentAnswer?.follow_up_question_text || review.isSubmittingFollowUp) return;

    review.setIsSubmittingFollowUp(true);
    try {
      const result = await sessionsApi.submitFollowUp(id, currentAnswer.id, {
        answer_text: review.followUpAnswer,
        output_language: sessionLanguage,
        question_started_at: questionStartedAt,
      });
      if (openQuestionIdRef.current !== question?.id) return;
      review.setCurrentAnswer(result);
      review.setFollowUpAnswer('');
      review.setPendingQuestionId(null);
      review.setShowFeedback(true);
      timer.clearTurn();
    } catch (err) {
      showSubmitError(err);
    } finally {
      review.setIsSubmittingFollowUp(false);
    }
  };

  return { submitAnswer, submitFollowUp };
}
