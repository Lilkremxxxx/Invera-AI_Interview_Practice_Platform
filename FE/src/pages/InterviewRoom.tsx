import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { WebcamTelemetry, TelemetryData } from '@/components/interview/WebcamTelemetry';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { sessionsApi, SessionDetail, QuestionOut, AnswerOut } from '@/lib/api';
import { clearPendingSessionCompletion, markPendingSessionCompletion } from '@/lib/session-completion';
import { CaptureControls } from './interview-room/CaptureControls';
import { getRoomCopy, type RoomLanguage } from './interview-room/copy';
import { EndSessionDialog } from './interview-room/EndSessionDialog';
import { InterviewerCard } from './interview-room/InterviewerCard';
import { BackgroundNotice, CompletingNotice, MicrophonePanel } from './interview-room/RoomNotices';
import { RoomTopBar } from './interview-room/RoomTopBar';
import { SessionNotFound } from './interview-room/SessionNotFound';
import { TimeLimitBar } from './interview-room/TimeLimitBar';

const RECORDING_LIMIT_SECONDS = 120;
const QUESTION_TIME_LIMIT_SECONDS = 300;

const InterviewRoom = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { language } = useLanguage();
  const copy = getRoomCopy(language);

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answer, setAnswer] = useState('');
  const [isRecording, setIsRecording] = useState(false);

  // Force user to end the session, block browser back button & page unload
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);

    const handlePopState = (event: PopStateEvent) => {
      window.history.pushState(null, '', window.location.href);
      toast({
        title: language === 'vi' ? 'Bắt buộc kết thúc phiên' : 'Session must be ended',
        description: language === 'vi'
          ? 'Bạn không thể quay lại. Vui lòng hoàn thành phỏng vấn hoặc bấm nút Kết thúc.'
          : 'You cannot go back. Please complete the interview or click End.',
        variant: 'destructive',
      });
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [language, toast]);
  const sessionLanguage: RoomLanguage = session?.language === 'en' ? 'en' : 'vi';
  const roomLanguage: RoomLanguage = session?.language === 'en' ? 'en' : language;
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState<AnswerOut | null>(null);
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [pendingQuestionId, setPendingQuestionId] = useState<number | null>(null);
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [hasTimedOut, setHasTimedOut] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [questionTurnStartedAt, setQuestionTurnStartedAt] = useState<number | null>(null);
  const [questionTurnType, setQuestionTurnType] = useState<'answer' | 'followup' | null>(null);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const timeoutHandledRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pendingAnswerUploadRef = useRef<Promise<unknown> | null>(null);

  const trackPendingAnswerUpload = (uploadPromise: Promise<unknown>) => {
    pendingAnswerUploadRef.current = uploadPromise;
    uploadPromise.finally(() => {
      if (pendingAnswerUploadRef.current === uploadPromise) {
        pendingAnswerUploadRef.current = null;
      }
    });
    return uploadPromise;
  };

  const waitForPendingAnswerUpload = async () => {
    const pendingUpload = pendingAnswerUploadRef.current;
    if (pendingUpload) {
      await pendingUpload.catch(() => {});
    }
  };

  function handleForceSubmitAnswer() {
    if (isRecording) {
      handleStopRecording();
    }
    void submitAnswerInternal();
  }

  function handleForceSubmitFollowUp() {
    void submitFollowUpInternal();
  }


  // Load session from sessionStorage (set by NewSession after create)
  useEffect(() => {
    if (!id) return;
    const cached = sessionStorage.getItem(`session_${id}`);
    if (cached) {
      try {
        setSession(JSON.parse(cached));
        return;
      } catch {
        // Ignore stale cached session JSON and fall back to the API.
      }
    }
    // Fallback: fetch from API
    sessionsApi.get(id).then(setSession).catch(() => {
      setLoadError(true);
    });
  }, [id]);

  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    setQuestionTurnType('answer');
    setQuestionTurnStartedAt(Date.now());
    setRemainingSeconds(QUESTION_TIME_LIMIT_SECONDS);
    timeoutHandledRef.current = false;
  }, [currentQuestion, session?.id, session?.status]);

  useEffect(() => {
    if (!currentAnswer?.follow_up_question_text || currentAnswer.follow_up_answer_text || !showFeedback) return;
    if (questionTurnType === 'followup') return;

    setQuestionTurnType('followup');
    setQuestionTurnStartedAt(Date.now());
    setRemainingSeconds(QUESTION_TIME_LIMIT_SECONDS);
    timeoutHandledRef.current = false;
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

  useEffect(() => {
    if (!id || !session || session.status !== 'IN_PROGRESS') return;
    if (remainingSeconds === null || remainingSeconds > 0 || timeoutHandledRef.current) return;
    if (questionTurnType === null) return;

    timeoutHandledRef.current = true;
    setHasTimedOut(true);

    if (questionTurnType === 'answer') {
      void handleForceSubmitAnswer();
      return;
    }

    void handleForceSubmitFollowUp();
  }, [
    handleForceSubmitAnswer,
    handleForceSubmitFollowUp,
    id,
    remainingSeconds,
    session,
    questionTurnType,
  ]);

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stream?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }

    const intervalId = window.setInterval(() => {
      setRecordingSeconds((current) => Math.min(RECORDING_LIMIT_SECONDS, current + 1));
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording || recordingSeconds < RECORDING_LIMIT_SECONDS) return;

    handleStopRecording();
    toast({
      title: copy.recordingLimitReached,
      description: copy.transcribing,
    });
  }, [copy.recordingLimitReached, copy.transcribing, isRecording, recordingSeconds, toast]);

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

  const questions: QuestionOut[] = session.questions || [];
  const totalQuestions = questions.length;
  const question = questions[currentQuestion];
  const isTimeUp = questionTurnType !== null && remainingSeconds === 0;
  const recordingSecondsLeft = Math.max(0, RECORDING_LIMIT_SECONDS - recordingSeconds);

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
      setQuestionTurnType(null);
      setQuestionTurnStartedAt(null);
      setRemainingSeconds(null);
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
      setQuestionTurnType(null);
      setQuestionTurnStartedAt(null);
      setRemainingSeconds(null);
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

  const stopRecordingTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const handleWebcamRecordingStart = (stream: MediaStream) => {
    mediaStreamRef.current = stream;
  };

  const handleWebcamRecordingStop = (videoBlob: Blob, telemetry: TelemetryData) => {
    setIsRecording(false);
    stopRecordingTracks();

    const currentQuestionId = question.id;
    let uploadPromise: Promise<unknown> = Promise.resolve();
    if (videoBlob.size && id) {
      const videoFile = new File([videoBlob], `session-${id}-${question.id}.webm`, { type: 'video/webm' });

      // Background upload (we preserve the promise)
      uploadPromise = trackPendingAnswerUpload(
        sessionsApi.submitVideoAnswer(
          id,
          videoFile,
          telemetry,
          sessionLanguage,
          currentQuestionId
        ).catch((err) => {
          console.error("Error uploading video answer in background:", err);
        }),
      );
    }

    void uploadPromise.catch((err) => {
      console.error("Error uploading video answer in background:", err);
    });

    void handleNextQuestion();
  };

  const handleStartRecording = async () => {
    if (isTimeUp || isTranscribing) return;
    if (session?.mode === 'camera') {
      const hasVideo = mediaStreamRef.current?.getVideoTracks().some((track) => track.readyState === 'live');
      if (!hasVideo) {
        toast({
          title: roomLanguage === 'vi' ? 'Vui lòng bật camera trước khi ghi hình.' : 'Please turn on your camera before recording.',
          variant: 'destructive',
        });
        return;
      }
      setIsRecording(true);
      return;
    }

    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      toast({
        title: copy.sttUnavailable,
        variant: 'destructive',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredMimeType = typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : undefined;
      const recorder = preferredMimeType
        ? new MediaRecorder(stream, { mimeType: preferredMimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        setIsRecording(false);
        stopRecordingTracks();

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        audioChunksRef.current = [];

        const currentQuestionId = question.id;
        let uploadPromise: Promise<unknown> = Promise.resolve();
        if (audioBlob.size && id) {
          const audioFile = new File([audioBlob], `session-${id}-${question.id}.webm`, { type: 'audio/webm' });

          // Background upload (we preserve the promise)
          uploadPromise = sessionsApi.transcribeAnswer(
            id,
            audioFile,
            sessionLanguage,
            currentQuestionId
          ).catch((err) => {
            console.error("Error uploading audio answer in background:", err);
          });
        }

        void uploadPromise.catch((err) => {
          console.error("Error uploading audio answer in background:", err);
        });

        void handleNextQuestion();
      };

      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      recorder.start(1250);
      setIsRecording(true);
    } catch (err) {
      stopRecordingTracks();
      toast({
        title: copy.sttPermissionDenied,
        description: err instanceof Error ? err.message : copy.retry,
        variant: 'destructive',
      });
    }
  };

  const handleStopRecording = () => {
    if (session?.mode === 'camera') {
      setIsRecording(false);
      stopRecordingTracks();
      return;
    }
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    mediaRecorderRef.current = null;
    recorder.stop();
  };

  const handleNextQuestion = async () => {
    setHasTimedOut(false);
    if (currentQuestion < totalQuestions - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setAnswer('');
      setFollowUpAnswer('');
      setShowFeedback(false);
      setCurrentAnswer(null);
      setPendingQuestionId(null);
      setIsSubmittingFollowUp(false);
      setQuestionTurnType('answer');
      setQuestionTurnStartedAt(Date.now());
      setRemainingSeconds(QUESTION_TIME_LIMIT_SECONDS);
      timeoutHandledRef.current = false;
    } else {
      // Last question — complete the session
      setIsCompleting(true);
      try {
        await waitForPendingAnswerUpload();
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
        await waitForPendingAnswerUpload();
        await sessionsApi.complete(id, { generateReport: false });
        sessionStorage.removeItem(`session_${id}`);
      } catch {
        // Still return to the session list if the best-effort completion call fails.
        clearPendingSessionCompletion();
      } finally {
        if (pendingAnswerUploadRef.current == null) {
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
              isRecording={isRecording}
              isTranscribing={isTranscribing}
              isTimeUp={isTimeUp}
              recordingSecondsLeft={recordingSecondsLeft}
              onStart={handleStartRecording}
              onStop={handleStopRecording}
            />

            <BackgroundNotice roomLanguage={roomLanguage} />
          </div>

          <div className="space-y-6 lg:col-span-8">
            {session?.mode === 'camera' ? (
              <WebcamTelemetry
                isRecording={isRecording}
                onRecordingStart={handleWebcamRecordingStart}
                onRecordingStop={handleWebcamRecordingStop}
                language={sessionLanguage}
                answerText={answer}
                onCameraReady={(stream) => {
                  mediaStreamRef.current = stream;
                }}
                onCameraClose={() => {
                  mediaStreamRef.current = null;
                }}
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
