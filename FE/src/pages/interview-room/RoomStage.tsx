import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Camera, Check, ChevronRight, CircleAlert, CloudUpload, Mic, Square, Volume2, VolumeX } from 'lucide-react';

import { InterviewerOrb } from '@/components/orb/InterviewerOrb';
import { Button } from '@/components/ui/button';
import { getLocalizedQuestionCategory, getLocalizedQuestionText, type QuestionOut } from '@/lib/api';
import { motionTokens, shouldAnimate } from '@/lib/motion';
import type { SpeechModelState } from '@/lib/speech/on-device';
import { cn } from '@/lib/utils';
import { formatCountdown, type RoomCopy, type RoomLanguage } from './copy';
import { createMicLevel } from './mic-level';
import { getOrbState, type RoomPhase } from './room-state';
import { useQuestionAudio } from './use-question-audio';
import type { SpeechCapture, UploadStatus } from './use-speech-capture';

interface RoomStageProps {
  copy: RoomCopy;
  sessionId: string;
  phase: RoomPhase;
  mode: string;
  roleLine: string;
  question: QuestionOut | undefined;
  questionNumber: number;
  isLast: boolean;
  sessionLanguage: RoomLanguage;
  isLastMinute: boolean;
  capture: Pick<SpeechCapture, 'recordingSecondsLeft' | 'streamRef' | 'uploads' | 'start' | 'stop'>;
  speechModel: SpeechModelState;
  onStartCamera: () => void;
  onNext: () => void;
  /** The camera preview, in camera sessions. */
  preview: ReactNode;
}

const RECORDING_ENDS_SOON_SECONDS = 10;
const primaryButton = 'w-full text-sidebar';

export function RoomStage({
  copy, sessionId, phase, mode, roleLine, question, questionNumber, isLast, sessionLanguage, isLastMinute, capture, speechModel,
  onStartCamera, onNext, preview,
}: RoomStageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownQuestionRef = useRef(question?.id);
  const [level] = useState(() => createMicLevel(capture.streamRef));
  useEffect(() => level.release, [level]);

  // The button that was pressed now belongs to another question, so start reading from the new one.
  useEffect(() => {
    if (shownQuestionRef.current === question?.id) return;
    shownQuestionRef.current = question?.id;
    const heading = headingRef.current;
    heading?.focus();
    if (!shouldAnimate({ essential: true })) return;
    heading?.animate?.(
      [{ opacity: 0, transform: `translateY(${motionTokens.distance.sm}px)` }, { opacity: 1, transform: 'none' }],
      { duration: motionTokens.duration.normal * 1000, easing: `cubic-bezier(${motionTokens.easing.enter.join()})` },
    );
  }, [question?.id]);

  // Only the button in the preview turns the camera off, and it is gone by then.
  const actionRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (phase === 'off') actionRef.current?.focus();
  }, [phase]);

  const questionText = question ? getLocalizedQuestionText(question, sessionLanguage) : '';
  const reader = useQuestionAudio({ sessionId, questionId: question?.id, text: questionText, language: sessionLanguage });
  const isReading = reader.status === 'starting' || reader.status === 'playing';

  const hasCamera = mode === 'camera';
  const status = copy.status(phase, { mode, isLast });
  const isRecording = phase === 'recording';
  const isFinishing = phase === 'sending' || phase === 'completing';
  const isWaiting = phase === 'loading' || phase === 'opening';

  return (
    <section className="grid items-start gap-4 lg:grid-cols-[minmax(18rem,1fr)_2fr] lg:gap-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-4">
          <div aria-hidden className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-3xl sm:h-16 sm:w-16">
            🤖
            <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-card bg-success" />
          </div>
          <div>
            <p className="font-semibold text-foreground">{copy.interviewer}</p>
            <p className="text-sm text-muted-foreground">{roleLine}</p>
          </div>
        </div>
        <div className="mt-5 rounded-xl bg-muted/50 p-4">
          {question && <p className="text-sm text-muted-foreground">{getLocalizedQuestionCategory(question, sessionLanguage)}</p>}
          <h1
            ref={headingRef}
            tabIndex={-1}
            lang={sessionLanguage}
            className="mt-2 scroll-mt-24 text-pretty break-words text-lg font-medium leading-7 text-foreground outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
          >
            {questionText}
          </h1>
        </div>
        {/* Off from the moment Record is pressed, or the microphone would hear it. */}
        <Button
          variant="outline"
          className="mt-4 h-11"
          disabled={!question || isRecording || isFinishing || phase === 'opening'}
          onClick={isReading ? reader.stop : () => void reader.play()}
        >
          {isReading ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          {isReading ? copy.stopReading : copy.listenToQuestion}
        </Button>
        <div aria-live="polite">{reader.status === 'unavailable' && <p className="mt-2 text-sm">{copy.cannotRead}</p>}</div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-3 shadow-md sm:p-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {hasCamera ? preview : (
          <div className="dark flex min-h-56 items-center justify-center rounded-xl bg-sidebar p-6 text-sidebar-foreground lg:min-h-[30rem]">
            <InterviewerOrb state={getOrbState(phase, reader.status === 'playing')} level={level} size={208} />
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        {/* Only what changed is read out, and never a countdown. */}
        <div role="status" aria-atomic="false" className="space-y-1">
          <p className="text-lg font-semibold text-foreground">{status.title}</p>
          {status.body && <p className="text-pretty text-muted-foreground">{status.body}</p>}
          {status.steps && (
            <ol className="list-decimal space-y-1 pl-5 pt-1">
              {status.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          )}
          {isLastMinute && !isFinishing && <p className="font-medium text-foreground">{copy.lastMinute}</p>}
          {isRecording && capture.recordingSecondsLeft <= RECORDING_ENDS_SOON_SECONDS && (
            <p className="font-medium text-foreground">{copy.recordingEnding}</p>
          )}
        </div>
        {(isRecording || phase === 'ready') && (
          <p className="mt-2 text-sm tabular-nums text-foreground">
            {isRecording ? copy.recordingLimit : copy.recordingMax} {formatCountdown(capture.recordingSecondsLeft)}
          </p>
        )}
        {hasCamera && phase === 'ready' && <p className="mt-3 text-pretty text-sm text-muted-foreground">{copy.cameraNote}</p>}
        <p className="mt-3 text-pretty text-sm tabular-nums text-muted-foreground">
          {speechModel.status === 'loading' && `${copy.speechLoading} ${speechModel.percent}%`}
          {speechModel.status === 'ready' && copy.speechReady}
          {speechModel.status === 'off' && copy.speechOff}
        </p>
        <UploadList copy={copy} uploads={capture.uploads} />

        <div className="sticky bottom-0 z-10 -mx-5 -mb-5 rounded-b-2xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:-mb-6 sm:p-6">
        {phase === 'timeUp' ? (
          <Button variant="accent" size="xl" className={primaryButton} onClick={onNext}>
            {isLast ? copy.finish : copy.nextQuestion}
            {isLast ? <Check aria-hidden /> : <ChevronRight aria-hidden />}
          </Button>
        ) : isRecording ? (
          <Button size="xl" className="w-full bg-red-100 text-red-800 hover:bg-red-200" onClick={capture.stop}>
            <Square className="fill-current" aria-hidden />
            {copy.stop}
          </Button>
        ) : hasCamera && ['off', 'blocked', 'failed'].includes(phase) ? (
          <Button ref={actionRef} variant="accent" size="xl" className={primaryButton} onClick={onStartCamera}>
            <Camera aria-hidden />
            {copy.startCamera}
          </Button>
        ) : (
          // While the microphone opens the button keeps the focus, so it must not be disabled for real.
          <Button
            variant="accent"
            size="xl"
            className={cn(primaryButton, 'aria-disabled:opacity-50')}
            disabled={isFinishing}
            aria-disabled={isWaiting || undefined}
            onClick={isWaiting ? undefined : () => {
              reader.stop();
              void capture.start();
            }}
          >
            <Mic aria-hidden />
            {copy.record}
          </Button>
        )}
        </div>
      </div>
    </section>
  );
}

/** Earlier answers that have not arrived. Toasts announce the problems, so this list is not a live region. */
function UploadList({ copy, uploads }: { copy: RoomCopy; uploads: Record<number, UploadStatus> }) {
  const text: Record<UploadStatus, string> = {
    sending: copy.uploadSending,
    retrying: `${copy.uploadRetrying}. ${copy.uploadRetryingBody}`,
    lost: copy.uploadFailed,
  };
  return (
    <ul className="mt-3 min-h-6 space-y-1 text-sm">
      {Object.entries(uploads).map(([number, status]) => (
        <li key={number} className={cn('flex items-start gap-2', status === 'lost' && 'font-medium text-red-700')}>
          {status === 'lost'
            ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            : <CloudUpload className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
          <span>{copy.questionLabel} {number}: {text[status]}</span>
        </li>
      ))}
    </ul>
  );
}
