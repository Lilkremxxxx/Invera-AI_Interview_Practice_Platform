import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  ArrowLeft,
  ChevronRight,
  X,
  Mic, 
  MicOff, 
  Video,
  VideoOff,
  Clock,
  Sparkles,
  AlertCircle,
  Lightbulb,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getLocalizedQuestionCategory, getLocalizedQuestionText, sessionsApi, SessionDetail, QuestionOut, AnswerOut } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { roleLabelMap } from '@/lib/mock-data';
import { WebcamTelemetry, TelemetryData } from '@/components/interview/WebcamTelemetry';
import { clearPendingSessionCompletion, markPendingSessionCompletion } from '@/lib/session-completion';

const RECORDING_LIMIT_SECONDS = 120;
const QUESTION_TIME_LIMIT_SECONDS = 300;

type SttLanguage = 'vi' | 'en';

const InterviewRoom = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { language } = useLanguage();
  const copy = {
    sessionNotFound: language === 'vi' ? 'Session không tìm thấy' : 'Session not found',
    sessionNotFoundBody: language === 'vi'
      ? 'Session này không còn tồn tại hoặc bạn không có quyền truy cập.'
      : 'This session no longer exists or you do not have permission to access it.',
    sessionList: language === 'vi' ? 'Danh sách sessions' : 'Sessions list',
    newSession: language === 'vi' ? 'Tạo session mới' : 'Create a new session',
    submitError: language === 'vi' ? 'Lỗi nộp bài' : 'Unable to submit answer',
    retry: language === 'vi' ? 'Vui lòng thử lại.' : 'Please try again.',
    completeError: language === 'vi' ? 'Không thể hoàn thành session.' : 'Unable to complete the session.',
    questionLabel: language === 'vi' ? 'Câu' : 'Question',
    end: language === 'vi' ? 'Kết thúc' : 'End',
    confirmEndTitle: language === 'vi' ? 'Kết thúc session?' : 'End this session?',
    confirmEnd: language === 'vi'
      ? 'Bạn có chắc muốn kết thúc session này? Những câu chưa làm sẽ không thể tiếp tục.'
      : 'Are you sure you want to end this session? Any unanswered questions will stay incomplete.',
    cancel: language === 'vi' ? 'Hủy' : 'Cancel',
    confirm: language === 'vi' ? 'Xác nhận kết thúc' : 'End session',
    stop: language === 'vi' ? 'Dừng' : 'Stop',
    record: language === 'vi' ? 'Ghi hình' : 'Record',
    recording: language === 'vi' ? 'Đang ghi âm...' : 'Recording...',
    recordingLimit: language === 'vi' ? 'Tự dừng sau' : 'Auto-stop in',
    recordingLimitReached: language === 'vi' ? 'Đã chạm giới hạn ghi âm, đang chuyển sang văn bản.' : 'Recording limit reached, transcribing now.',
    transcribing: language === 'vi' ? 'Đang chuyển giọng nói thành văn bản...' : 'Transcribing your recording...',
    sttUnavailable: language === 'vi' ? 'Trình duyệt này không hỗ trợ ghi âm.' : 'This browser does not support audio recording.',
    sttPermissionDenied: language === 'vi' ? 'Không thể truy cập microphone.' : 'Unable to access the microphone.',
    sessionLanguage: language === 'vi' ? 'Ngôn ngữ phiên' : 'Session language',
    vietnameseLang: language === 'vi' ? 'Tiếng Việt' : 'Vietnamese',
    englishLang: language === 'vi' ? 'Tiếng Anh' : 'English',
    takeSeconds: language === 'vi' ? 'Thường mất khoảng 15-30 giây' : 'Usually takes about 15-30 seconds',
    timeLeft: language === 'vi' ? 'Còn lại' : 'Time left',
  };
  const levelLabels: Record<string, { vi: string; en: string }> = {
    intern: { vi: 'Intern', en: 'Intern' },
    fresher: { vi: 'Fresher', en: 'Fresher' },
    junior: { vi: 'Junior', en: 'Junior' },
    mid: { vi: 'Mid-level', en: 'Mid-level' },
    senior: { vi: 'Senior', en: 'Senior' },
  };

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
  const sessionLanguage: SttLanguage = session?.language === 'en' ? 'en' : 'vi';
  const roomLanguage: SttLanguage = session?.language === 'en' ? 'en' : language;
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
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2">{copy.sessionNotFound}</h2>
          <p className="text-muted-foreground mb-6">
            {copy.sessionNotFoundBody}
          </p>
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={() => navigate('/app/sessions')}>
              <ArrowLeft className="w-4 h-4" />
              {copy.sessionList}
            </Button>
            <Button variant="accent" onClick={() => navigate('/app/new')}>
              {copy.newSession}
            </Button>
          </div>
        </div>
      </div>
    );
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
  const progress = totalQuestions > 0 ? ((currentQuestion + 1) / totalQuestions) * 100 : 0;
  const isTimeUp = questionTurnType !== null && remainingSeconds === 0;
  const recordingSecondsLeft = Math.max(0, RECORDING_LIMIT_SECONDS - recordingSeconds);

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };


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
      <AlertDialog open={endDialogOpen} onOpenChange={setEndDialogOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.confirmEndTitle}</AlertDialogTitle>
            <AlertDialogDescription>{copy.confirmEnd}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCompleting}>{copy.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isCompleting}
              onClick={(event) => {
                event.preventDefault();
                void handleEndSession();
              }}
            >
              {isCompleting ? <Loader2 className="w-4 h-4 animate-spin" /> : copy.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Top Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-card border-b px-6 lg:px-12 py-3">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-accent">
              {copy.questionLabel} {currentQuestion + 1} / {totalQuestions}
            </span>
            <div className="w-32 hidden sm:block">
              <Progress value={progress} className="h-2" />
            </div>
            <span className="text-xs text-muted-foreground hidden sm:inline capitalize">
              {(roleLabelMap[session.role]?.en || session.role)} • {(levelLabels[session.level]?.en || session.level)}
            </span>
          </div>
          
          <div className="flex items-center gap-4">
            {remainingSeconds !== null && (
              <div className={cn(
                "hidden sm:flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium",
                remainingSeconds <= 60
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-info/20 bg-info/10 text-info"
              )}>
                <Clock className="w-4 h-4" />
                <span>{copy.timeLeft} {formatCountdown(remainingSeconds)}</span>
              </div>
            )}
            <Button variant="destructive" size="sm" onClick={() => setEndDialogOpen(true)}>
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">{copy.end}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="pt-20 pb-8 px-4 sm:px-6 lg:px-12">
        <div className="w-full grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-4">
            <div className="bg-card rounded-2xl border p-5 sm:p-6 md:p-8">
              <div className="flex items-center gap-4 mb-6">
                <div className="relative">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl gradient-accent flex items-center justify-center">
                    <span className="text-2xl sm:text-3xl">🤖</span>
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-success flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-success-foreground animate-pulse" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-foreground text-base sm:text-lg">AI Interviewer</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground capitalize">
                    {roleLabelMap[session.role]?.en || session.role} • {levelLabels[session.level]?.en || session.level}
                  </p>
                </div>
              </div>

              {question && (
                <div className="bg-muted/50 rounded-xl p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-xs font-medium",
                      question.difficulty === 'easy' ? "bg-success/20 text-success" :
                      question.difficulty === 'medium' ? "bg-warning/20 text-warning" :
                      "bg-destructive/20 text-destructive"
                    )}>
                      {question.difficulty}
                    </span>
                    <span className="text-xs text-muted-foreground">{getLocalizedQuestionCategory(question, sessionLanguage)}</span>
                  </div>
                  <p className="text-foreground text-base sm:text-lg leading-relaxed">
                    "{getLocalizedQuestionText(question, sessionLanguage)}"
                  </p>
                </div>
              )}
            </div>

            <div className="bg-card rounded-2xl border p-5 sm:p-6 md:p-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="font-semibold text-foreground">
                  {session?.mode === 'camera'
                    ? (roomLanguage === 'vi' ? 'Điều khiển camera' : 'Camera controls')
                    : (roomLanguage === 'vi' ? 'Điều khiển ghi hình' : 'Camera controls')}
                </h4>
                <Badge variant="secondary" className="rounded-full px-3 py-1">
                  {session?.mode === 'camera'
                    ? (roomLanguage === 'vi' ? 'Camera' : 'Camera')
                    : (roomLanguage === 'vi' ? 'Camera' : 'Camera')}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{copy.sessionLanguage}</span>
                  <span>{sessionLanguage === 'vi' ? copy.vietnameseLang : copy.englishLang}</span>
                </div>

                <Button
                  variant={isRecording ? 'destructive' : 'outline'}
                  size="sm"
                  onClick={isRecording ? handleStopRecording : handleStartRecording}
                  disabled={isTimeUp || isTranscribing}
                  className="flex-1 sm:flex-none"
                >
                  {isRecording ? (
                    session?.mode === 'camera' ? <VideoOff className="w-4 h-4" /> : <MicOff className="w-4 h-4" />
                  ) : (
                    session?.mode === 'camera' ? <Video className="w-4 h-4" /> : <Mic className="w-4 h-4" />
                  )}
                  {isRecording
                    ? copy.stop
                    : session?.mode === 'camera'
                      ? (roomLanguage === 'vi' ? 'Ghi hình' : 'Record')
                      : copy.record}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-accent/20 bg-accent/5 px-3 py-2 text-sm">
                <Badge variant="secondary" className="rounded-full border border-accent/20 bg-background/80 px-3 py-1 text-foreground">
                  {isRecording ? (
                    session?.mode === 'camera' ? <Video className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  {isRecording
                    ? (session?.mode === 'camera' ? (roomLanguage === 'vi' ? 'Đang ghi hình...' : 'Recording...') : copy.recording)
                    : copy.transcribing}
                </Badge>
                <span className="text-muted-foreground">
                  {isRecording
                    ? `${copy.recordingLimit} ${formatCountdown(recordingSecondsLeft)}`
                    : copy.takeSeconds}
                </span>
              </div>
            </div>

            <div className="bg-info/10 border border-info/20 rounded-xl p-4 flex gap-3">
              <Lightbulb className="w-5 h-5 text-info flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground mb-1">
                  {roomLanguage === 'vi' ? 'Phản hồi nền' : 'Background processing'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {roomLanguage === 'vi'
                    ? 'Khi bạn dừng trả lời, hệ thống sẽ tự chuyển sang câu tiếp theo và tiếp tục chấm điểm ở nền.'
                    : 'When you stop speaking, the app automatically advances and continues scoring in the background.'}
                </p>
              </div>
            </div>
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
              <div className="bg-card rounded-2xl border p-6 sm:p-8 flex flex-col items-center justify-center space-y-4 shadow-sm min-h-[320px] sm:min-h-[380px] h-full text-center">
                <div className="w-16 h-16 rounded-full bg-accent/15 flex items-center justify-center animate-pulse">
                  <Mic className="w-8 h-8 text-accent" />
                </div>
                <h4 className="font-semibold text-foreground">
                  {roomLanguage === 'vi' ? 'Chế độ camera' : 'Camera mode'}
                </h4>
                <p className="text-sm text-muted-foreground max-w-md">
                  {roomLanguage === 'vi'
                    ? 'Nhấn nút ghi âm, trả lời xong thì dừng. Câu tiếp theo sẽ mở tự động ngay lập tức.'
                    : 'Press record, answer the question, then stop. The next question opens immediately.'}
                </p>
              </div>
            )}

            {isCompleting && (
              <div className="bg-card rounded-2xl border p-8 text-center">
                <div className="w-16 h-16 rounded-2xl gradient-accent flex items-center justify-center mx-auto mb-4 animate-pulse">
                  <Sparkles className="w-8 h-8 text-accent-foreground" />
                </div>
                <h4 className="font-semibold text-foreground mb-2">
                  {roomLanguage === 'vi' ? 'Đang hoàn thành session...' : 'Completing the session...'}
                </h4>
                <p className="text-sm text-muted-foreground">
                  {roomLanguage === 'vi'
                    ? 'Các câu trả lời vẫn đang được xử lý ở nền.'
                    : 'Your answers are still being processed in the background.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {hasTimedOut && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur border-t p-4 flex items-center justify-between shadow-[0_-8px_30px_rgb(0,0,0,0.12)] animate-in slide-in-from-bottom duration-300">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {roomLanguage === 'vi' ? 'Đã hết thời gian (5 phút)' : 'Time limit exceeded (5m)'}
              </p>
              <p className="text-xs text-muted-foreground">
                {roomLanguage === 'vi' 
                  ? 'Câu trả lời của bạn đã được lưu tự động. Vui lòng chuyển sang câu tiếp theo.'
                  : 'Your answer has been auto-submitted. Please proceed to the next question.'}
              </p>
            </div>
          </div>
          <Button
            variant="accent"
            size="default"
            onClick={() => void handleNextQuestion()}
            className="flex items-center gap-2 px-6 shadow-md hover:shadow-lg transition-all font-semibold"
          >
            {currentQuestion < totalQuestions - 1 ? (
              <>
                <span>{roomLanguage === 'vi' ? 'Câu tiếp theo' : 'Next question'}</span>
                <ChevronRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>{roomLanguage === 'vi' ? 'Hoàn thành phiên' : 'Finish session'}</span>
                <Sparkles className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
};

export default InterviewRoom;
