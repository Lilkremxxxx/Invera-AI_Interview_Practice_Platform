import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { WebcamTelemetry } from '@/components/interview/WebcamTelemetry';
import type { CameraStatus } from '@/components/interview/telemetry/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { getRoomCopy, type RoomLanguage } from './interview-room/copy';
import { EndSessionDialog } from './interview-room/EndSessionDialog';
import { getRoomPhase } from './interview-room/room-state';
import { RoomMessage } from './interview-room/RoomMessage';
import { RoomStage } from './interview-room/RoomStage';
import { RoomTopBar } from './interview-room/RoomTopBar';
import { useAnswerReview } from './interview-room/use-answer-review';
import { useAnswerSubmission } from './interview-room/use-answer-submission';
import { useInterviewSession } from './interview-room/use-interview-session';
import { useLeaveGuard } from './interview-room/use-leave-guard';
import { useQuestionTimer } from './interview-room/use-question-timer';
import { useSessionNavigation } from './interview-room/use-session-navigation';
import { useSpeechCapture } from './interview-room/use-speech-capture';

const LAST_MINUTE_SECONDS = 60;

const InterviewRoom = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { language } = useLanguage();
  const copy = getRoomCopy(language);

  useLeaveGuard(language, toast);
  const { session, setSession, loadError, reload } = useInterviewSession(id);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [camera, setCamera] = useState<{ status: CameraStatus; start: () => void } | null>(null);
  const review = useAnswerReview();

  // The question is asked in the language of the session, the room speaks the language of the interface.
  const sessionLanguage: RoomLanguage = session?.language === 'en' ? 'en' : 'vi';
  const questions = session?.questions || [];
  const totalQuestions = questions.length;
  const question = questions[currentQuestion];

  // The callbacks below run after render, so they may use hooks declared further down. Keep the order of
  // these hooks: their effects run in the order the hooks are called.
  const timer = useQuestionTimer({
    id,
    session,
    currentQuestion,
    currentAnswer: review.currentAnswer,
    showFeedback: review.showFeedback,
    onTimeUp: (turn) => {
      if (turn === 'followup') {
        void submission.submitFollowUp();
        return;
      }
      if (capture.isRecording) {
        capture.stop(); // the recording is the answer: a written one would overwrite it
        return;
      }
      void submission.submitAnswer();
    },
  });
  const capture = useSpeechCapture({
    sessionId: id,
    mode: session?.mode,
    question,
    questionNumber: currentQuestion + 1,
    sessionLanguage,
    copy,
    toast,
    isTimeUp: timer.isTimeUp,
    onCaptured: () => void navigation.goToNextQuestion(),
  });

  const submission = useAnswerSubmission({
    id, session, setSession, question, sessionLanguage, review, timer, copy, toast,
  });
  const navigation = useSessionNavigation({
    id, currentQuestion, setCurrentQuestion, totalQuestions, review, timer, capture, navigate, copy, toast,
  });

  if (loadError || !session) {
    return <RoomMessage state={loadError ?? 'loading'} copy={copy} onRetry={reload} />;
  }

  const { currentAnswer, showFeedback } = review;
  const followUp = (showFeedback && !currentAnswer?.follow_up_answer_text && !timer.isTimeUp
    && currentAnswer?.follow_up_question_text) || null;
  const isLastMinute = timer.remainingSeconds !== null && timer.remainingSeconds <= LAST_MINUTE_SECONDS;
  const phase = getRoomPhase({
    device: session.mode === 'camera' ? camera?.status ?? 'ready' : capture.microphone,
    isRecording: capture.isRecording,
    hasTimedOut: timer.hasTimedOut,
    isFollowUp: followUp !== null,
    isCompleting: navigation.isCompleting,
    isUploading: Object.values(capture.uploads).some((status) => status !== 'lost'),
  });

  return (
    <div className="min-h-[100svh] bg-background">
      <EndSessionDialog
        copy={copy}
        open={navigation.endDialogOpen}
        onOpenChange={navigation.setEndDialogOpen}
        isRecording={capture.isRecording}
        isCompleting={navigation.isCompleting}
        onConfirm={() => void navigation.endSession()}
      />
      <RoomTopBar
        copy={copy}
        session={session}
        currentQuestion={currentQuestion}
        totalQuestions={totalQuestions}
        remainingSeconds={timer.remainingSeconds}
        isLastMinute={isLastMinute}
        onEnd={() => navigation.setEndDialogOpen(true)}
      />
      <main className="mx-auto max-w-6xl p-4 sm:px-6">
        <RoomStage
          copy={copy}
          phase={phase}
          mode={session.mode}
          question={question}
          questionNumber={currentQuestion + 1}
          isLast={currentQuestion >= totalQuestions - 1}
          sessionLanguage={sessionLanguage}
          followUp={followUp}
          isLastMinute={isLastMinute && phase !== 'timeUp'}
          capture={capture}
          onStartCamera={() => camera?.start()}
          onNext={() => void navigation.goToNextQuestion()}
          preview={session.mode === 'camera' && (
            <WebcamTelemetry
              compact
              isRecording={capture.isRecording}
              language={sessionLanguage}
              uiLanguage={language}
              answerText={review.answer}
              onStatusChange={(status, start) => setCamera({ status, start })}
              {...capture.webcamHandlers}
            />
          )}
        />
      </main>
    </div>
  );
};

export default InterviewRoom;
