import { useState } from 'react';

import type { AnswerOut } from '@/lib/api';

/**
 * State of the answer being given and reviewed. None of it is rendered any more, but it drives the
 * polling, the follow-up countdown and the payloads in use-answer-submission.
 */
export function useAnswerReview() {
  const [answer, setAnswer] = useState('');
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [currentAnswer, setCurrentAnswer] = useState<AnswerOut | null>(null);
  const [pendingQuestionId, setPendingQuestionId] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);

  const reset = () => {
    setAnswer('');
    setFollowUpAnswer('');
    setShowFeedback(false);
    setCurrentAnswer(null);
    setPendingQuestionId(null);
    setIsSubmittingFollowUp(false);
  };

  return {
    answer,
    followUpAnswer, setFollowUpAnswer,
    currentAnswer, setCurrentAnswer,
    pendingQuestionId, setPendingQuestionId,
    showFeedback, setShowFeedback,
    isSubmittingFollowUp, setIsSubmittingFollowUp,
    reset,
  };
}

export type AnswerReview = ReturnType<typeof useAnswerReview>;
