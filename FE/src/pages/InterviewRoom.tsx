import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { WebcamTelemetry } from '@/components/interview/WebcamTelemetry';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { CaptureControls } from './interview-room/CaptureControls';
import { getRoomCopy, type RoomLanguage } from './interview-room/copy';
import { EndSessionDialog } from './interview-room/EndSessionDialog';
import { InterviewerCard } from './interview-room/InterviewerCard';
import { BackgroundNotice, CompletingNotice, MicrophonePanel } from './interview-room/RoomNotices';
import { RoomTopBar } from './interview-room/RoomTopBar';
import { SessionNotFound } from './interview-room/SessionNotFound';
import { TimeLimitBar } from './interview-room/TimeLimitBar';
import { useAnswerReview } from './interview-room/use-answer-review';
import { useAnswerSubmission } from './interview-room/use-answer-submission';
import { useInterviewSession } from './interview-room/use-interview-session';
import { useLeaveGuard } from './interview-room/use-leave-guard';
import { useQuestionTimer } from './interview-room/use-question-timer';
import { useSessionNavigation } from './interview-room/use-session-navigation';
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
  const review = useAnswerReview();

  const sessionLanguage: RoomLanguage = session?.language === 'en' ? 'en' : 'vi';
  const roomLanguage: RoomLanguage = session?.language === 'en' ? 'en' : language;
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
    roomLanguage,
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

  return (
    <div className="min-h-screen bg-background">
      <EndSessionDialog
        copy={copy}
        open={navigation.endDialogOpen}
        onOpenChange={navigation.setEndDialogOpen}
        isCompleting={navigation.isCompleting}
        onConfirm={() => void navigation.endSession()}
      />
      {/* Top Bar */}
      <RoomTopBar
        copy={copy}
        session={session}
        currentQuestion={currentQuestion}
        totalQuestions={totalQuestions}
        remainingSeconds={timer.remainingSeconds}
        onEnd={() => navigation.setEndDialogOpen(true)}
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
              isTranscribing={navigation.isCompleting}
              isTimeUp={timer.isTimeUp}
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
                answerText={review.answer}
                {...capture.webcamHandlers}
              />
            ) : (
              <MicrophonePanel roomLanguage={roomLanguage} />
            )}

            {navigation.isCompleting && <CompletingNotice roomLanguage={roomLanguage} />}
          </div>
        </div>
      </div>
      
      {timer.hasTimedOut && (
        <TimeLimitBar
          roomLanguage={roomLanguage}
          hasNextQuestion={currentQuestion < totalQuestions - 1}
          onNext={() => void navigation.goToNextQuestion()}
        />
      )}
    </div>
  );
};

export default InterviewRoom;
