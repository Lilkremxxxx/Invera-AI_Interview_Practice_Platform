import { useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';

import type { toast as toastFn } from '@/hooks/use-toast';
import { sessionsApi } from '@/lib/api';
import { clearPendingSessionCompletion, markPendingSessionCompletion } from '@/lib/session-completion';
import type { RoomCopy } from './copy';
import type { AnswerReview } from './use-answer-review';
import type { QuestionTimer } from './use-question-timer';
import type { SpeechCapture } from './use-speech-capture';

interface UseSessionNavigationOptions {
  id: string | undefined;
  currentQuestion: number;
  setCurrentQuestion: (index: number) => void;
  totalQuestions: number;
  review: AnswerReview;
  timer: QuestionTimer;
  capture: SpeechCapture;
  navigate: NavigateFunction;
  copy: RoomCopy;
  toast: typeof toastFn;
}

/** Moving to the next question, finishing after the last one, and ending early. */
export function useSessionNavigation({
  id, currentQuestion, setCurrentQuestion, totalQuestions, review, timer, capture, navigate, copy, toast,
}: UseSessionNavigationOptions) {
  const [isCompleting, setIsCompleting] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  const goToNextQuestion = async () => {
    timer.setHasTimedOut(false);
    if (currentQuestion < totalQuestions - 1) {
      setCurrentQuestion(currentQuestion + 1);
      review.reset();
      timer.startTurn('answer');
    } else {
      // Last question — complete the session. Time must not run out on it while its upload is awaited.
      timer.clearTurn();
      setIsCompleting(true);
      try {
        await capture.waitForPendingUploads();
        await sessionsApi.complete(id!, { generateReport: true });
        sessionStorage.removeItem(`session_${id}`);
        navigate('/app/sessions');
      } catch (err) {
        toast({
          title: copy.submitError,
          description: copy.completeError,
          variant: 'destructive',
        });
        navigate('/app/sessions');
      } finally {
        setIsCompleting(false);
      }
    }
  };

  const endSession = async () => {
    setEndDialogOpen(false);
    if (!id) {
      navigate('/app/sessions');
      return;
    }

    await capture.finish();
    markPendingSessionCompletion(id);
    // The leave guard goes with the room, and an answer may still be on its way.
    const askBeforeClosing = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', askBeforeClosing);
    void (async () => {
      try {
        await capture.waitForPendingUploads();
        await sessionsApi.complete(id, { generateReport: false });
        sessionStorage.removeItem(`session_${id}`);
      } catch {
        // Still return to the session list if the best-effort completion call fails.
        clearPendingSessionCompletion();
      } finally {
        window.removeEventListener('beforeunload', askBeforeClosing);
        if (!capture.hasPendingUploads()) {
          sessionStorage.removeItem(`session_${id}`);
        }
      }
    })();
    navigate('/app/sessions');
  };

  return { isCompleting, endDialogOpen, setEndDialogOpen, goToNextQuestion, endSession };
}
