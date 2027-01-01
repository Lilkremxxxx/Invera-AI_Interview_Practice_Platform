import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { WebcamTelemetry } from '@/components/interview/WebcamTelemetry';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { sessionsApi, AnswerOut } from '@/lib/api';
import { clearPendingSessionCompletion, markPendingSessionCompletion } from '@/lib/session-completion';
import { CaptureControls } from './interview-room/CaptureControls';
import { getRoomCopy, type RoomLanguage } from './interview-room/copy';
import { EndSessionDialog } from './interview-room/EndSessionDialog';
import { InterviewerCard } from './interview-room/InterviewerCard';
import { BackgroundNotice, CompletingNotice, MicrophonePanel } from './interview-room/RoomNotices';
import { RoomTopBar } from './interview-room/RoomTopBar';
import { SessionNotFound } from './interview-room/SessionNotFound';
import { TimeLimitBar } from './interview-room/TimeLimitBar';
import { useInterviewSession } from './interview-room/use-interview-session';
import { useLeaveGuard } from './interview-room/use-leave-guard';
import { useQuestionTimer } from './interview-room/use-question-timer';
import { useSpeechCapture } from './interview-room/use-speech-capture';

const InterviewRoom = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { language } = useLanguage();
  const copy = getRoomCopy(language);

  useLeaveGuard(language, toast);
  const { session, setSession, loadError } = useInterviewSession(id);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answer, setAnswer] = useState('');

  const sessionLanguage: RoomLanguage = session?.language === 'en' ? 'en' : 'vi';
  const roomLanguage: RoomLanguage = session?.language === 'en' ? 'en' : language;
  const [showFeedback, setShowFeedback] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState<AnswerOut | null>(null);
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [pendingQuestionId, setPendingQuestionId] = useState<number | null>(null);
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const questions = session?.questions || [];
  const totalQuestions = questions.length;
  const question = questions[currentQuestion];

  function handleForceSubmitAnswer() {
    if (capture.isRecording) {
      capture.stop();
    }
    void submitAnswerInternal();
  }

  function handleForceSubmitFollowUp() {
    void submitFollowUpInternal();
  }


  const timer = useQuestionTimer({
    id,
    session,
    currentQuestion,
    currentAnswer,
    showFeedback,
    onTimeUp: (turn) => (turn === 'answer' ? handleForceSubmitAnswer() : handleForceSubmitFollowUp()),
  });
  const { remainingSeconds, questionTurnStartedAt, hasTimedOut, isTimeUp } = timer;

  const capture = useSpeechCapture({
    sessionId: id,
    mode: session?.mode,
    question,
    sessionLanguage,
    roomLanguage,
    copy,
    toast,
    isTimeUp,
    onCaptured: () => void handleNextQuestion(),
  });

  useEffect(() => {
    if (!id || !showFeedback || pendingQuestionId == null || !session || session.status !== 'IN_PROGRESS') {
      return;
    }

    let active = true;

    const refreshCurrentAnswer = async () => {
      try {
        const refreshed = await sessionsApi.get(id);
        if (!active) return;
        setSession(refreshed);

        const latestAnswer = refreshed.answers.find((item) => item.question_id === pendingQuestionId);
        if (!latestAnswer) return;

        setCurrentAnswer(latestAnswer);
      } catch {
        // Keep polling until the backend catches up.
      }
    };

    void refreshCurrentAnswer();
    const intervalId = window.setInterval(() => {
      void refreshCurrentAnswer();
    }, 2000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [id, pendingQuestionId, session, showFeedback]);

  if (loadError) {
    return <SessionNotFound copy={copy} />;
  }

  // Session chưa load xong → spinner
  if (!session) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  const submitAnswerInternal = async () => {
    if (!question || !id) return;

    try {
      const result = await sessionsApi.submitAnswer(id, {
        question_id: question.id,
        answer_text: answer,
        output_language: sessionLanguage,
        question_started_at: questionTurnStartedAt ? new Date(questionTurnStartedAt).toISOString() : undefined,
      });
      setCurrentAnswer(result);
      setPendingQuestionId(result.question_id);
      setFollowUpAnswer('');
      setShowFeedback(true);
      timer.clearTurn();
    } catch (err) {
      toast({
        title: copy.submitError,
        description: err instanceof Error ? err.message : copy.retry,
        variant: 'destructive',
      });
    }
  };

  const submitFollowUpInternal = async () => {
    if (!id || !currentAnswer?.follow_up_question_text || isSubmittingFollowUp) return;

    setIsSubmittingFollowUp(true);
    try {
      const result = await sessionsApi.submitFollowUp(id, currentAnswer.id, {
        answer_text: followUpAnswer,
        output_language: sessionLanguage,
        question_started_at: questionTurnStartedAt ? new Date(questionTurnStartedAt).toISOString() : undefined,
      });
      setCurrentAnswer(result);
      setFollowUpAnswer('');
      setPendingQuestionId(null);
      setShowFeedback(true);
      timer.clearTurn();
    } catch (err) {
      toast({
        title: copy.submitError,
        description: err instanceof Error ? err.message : copy.retry,
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingFollowUp(false);
    }
  };

  const handleNextQuestion = async () => {
    timer.setHasTimedOut(false);
    if (currentQuestion < totalQuestions - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setAnswer('');
      setFollowUpAnswer('');
      setShowFeedback(false);
      setCurrentAnswer(null);
      setPendingQuestionId(null);
      setIsSubmittingFollowUp(false);
      timer.startTurn('answer');
    } else {
      // Last question — complete the session
      setIsCompleting(true);
      try {
        await capture.waitForPendingUpload();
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

  const handleEndSession = async () => {
    setEndDialogOpen(false);
    if (!id) {
      navigate('/app/sessions');
      return;
    }

    markPendingSessionCompletion(id);
    void (async () => {
      try {
        await capture.waitForPendingUpload();
        await sessionsApi.complete(id, { generateReport: false });
        sessionStorage.removeItem(`session_${id}`);
      } catch {
        // Still return to the session list if the best-effort completion call fails.
        clearPendingSessionCompletion();
      } finally {
        if (!capture.hasPendingUpload()) {
          sessionStorage.removeItem(`session_${id}`);
        }
      }
    })();
    navigate('/app/sessions');
  };

  return (
    <div className="min-h-screen bg-background">
      <EndSessionDialog
        copy={copy}
        open={endDialogOpen}
        onOpenChange={setEndDialogOpen}
        isCompleting={isCompleting}
        onConfirm={() => void handleEndSession()}
      />
      {/* Top Bar */}
      <RoomTopBar
        copy={copy}
        session={session}
        currentQuestion={currentQuestion}
        totalQuestions={totalQuestions}
        remainingSeconds={remainingSeconds}
        onEnd={() => setEndDialogOpen(true)}
      />

      {/* Main Content */}
      <div className="pt-20 pb-8 px-4 sm:px-6 lg:px-12">
        <div className="w-full grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-4">
            <InterviewerCard session={session} question={question} language={sessionLanguage} />

            <CaptureControls
              copy={copy}
              mode={session.mode}
              roomLanguage={roomLanguage}
              sessionLanguage={sessionLanguage}
              isRecording={capture.isRecording}
              isTranscribing={capture.isTranscribing}
              isTimeUp={isTimeUp}
              recordingSecondsLeft={capture.recordingSecondsLeft}
              onStart={capture.start}
              onStop={capture.stop}
            />

            <BackgroundNotice roomLanguage={roomLanguage} />
          </div>

          <div className="space-y-6 lg:col-span-8">
            {session?.mode === 'camera' ? (
              <WebcamTelemetry
                isRecording={capture.isRecording}
                language={sessionLanguage}
                answerText={answer}
                {...capture.webcamHandlers}
              />
            ) : (
              <MicrophonePanel roomLanguage={roomLanguage} />
            )}

            {isCompleting && <CompletingNotice roomLanguage={roomLanguage} />}
          </div>
        </div>
      </div>
      
      {hasTimedOut && (
        <TimeLimitBar
          roomLanguage={roomLanguage}
          hasNextQuestion={currentQuestion < totalQuestions - 1}
          onNext={() => void handleNextQuestion()}
        />
      )}
    </div>
  );
};

export default InterviewRoom;
