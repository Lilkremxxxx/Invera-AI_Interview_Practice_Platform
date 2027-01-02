import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Camera, Check, ChevronRight, CircleAlert, CloudUpload, Mic, Square, Volume2, VolumeX } from 'lucide-react';

import { InterviewerOrb } from '@/components/orb/InterviewerOrb';
import { Button } from '@/components/ui/button';
import { getLocalizedQuestionCategory, getLocalizedQuestionText, type QuestionOut } from '@/lib/api';
import { motionTokens, shouldAnimate, usePrefersReducedMotion } from '@/lib/motion';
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
const primaryButton = 'w-full sm:w-auto sm:min-w-64';

export function RoomStage({
  copy, sessionId, phase, mode, question, questionNumber, isLast, sessionLanguage, isLastMinute, capture, speechModel,
  onStartCamera, onNext, preview,
}: RoomStageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownQuestionRef = useRef(question?.id);
  const reduced = usePrefersReducedMotion();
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
    <section
      className={cn(
        'dark grid min-h-[calc(100svh-6rem-1px)] grid-rows-[auto_auto_1fr_auto] items-center gap-x-4 gap-y-6 rounded-2xl border border-sidebar-border bg-sidebar px-4 pt-6 text-center text-sidebar-foreground',
        'sm:px-8 lg:min-h-[min(44rem,calc(100svh-7rem))] lg:pt-10',
        hasCamera ? 'grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[3fr_2fr] lg:gap-x-12' : 'grid-cols-1',
      )}
    >
      <div className="col-span-full lg:col-span-1">
        {question && <p className="text-sm">{getLocalizedQuestionCategory(question, sessionLanguage)}</p>}
        <h1
          ref={headingRef}
          tabIndex={-1}
          lang={sessionLanguage}
          className="mx-auto mt-2 max-w-2xl scroll-mt-24 text-balance break-words text-xl font-semibold leading-8 text-white outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-sidebar-foreground sm:text-2xl sm:leading-9"
        >
          {questionText}
        </h1>
        {/* Off from the moment Record is pressed, or the microphone would hear it. */}
        <Button
          variant="outline"
          className="mt-3 h-11 border-sidebar-foreground/60 bg-transparent hover:bg-sidebar-accent hover:text-sidebar-foreground"
          disabled={!question || isRecording || isFinishing || phase === 'opening'}
          onClick={isReading ? reader.stop : () => void reader.play()}
        >
          {isReading ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          {isReading ? copy.stopReading : copy.listenToQuestion}
        </Button>
        <div aria-live="polite">{reader.status === 'unavailable' && <p className="mt-2 text-sm">{copy.cannotRead}</p>}</div>
      </div>

      <div className="flex justify-center">
        <InterviewerOrb
          state={getOrbState(phase, reader.status === 'playing')}
          level={level}
          size={hasCamera ? 128 : 176}
          tier={hasCamera && !reduced ? 'css' : undefined}
        />
      </div>

      {hasCamera && (
        <div className="mx-auto w-full max-w-sm lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:max-w-none">{preview}</div>
      )}

      <div className="col-span-full self-start lg:col-span-1">
        {/* Only what changed is read out, and never a countdown. */}
        <div role="status" aria-atomic="false" className="mx-auto max-w-xl space-y-1">
          <p className="text-lg font-semibold text-white">{status.title}</p>
          {status.body && <p className="text-pretty">{status.body}</p>}
          {status.steps && (
            <ol className="mx-auto w-fit list-decimal space-y-1 pl-5 pt-1 text-left">
              {status.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          )}
          {isLastMinute && !isFinishing && <p className="font-medium text-white">{copy.lastMinute}</p>}
          {isRecording && capture.recordingSecondsLeft <= RECORDING_ENDS_SOON_SECONDS && (
            <p className="font-medium text-white">{copy.recordingEnding}</p>
          )}
        </div>
        {(isRecording || phase === 'ready') && (
          <p className="mt-2 text-sm tabular-nums">
            {isRecording ? copy.recordingLimit : copy.recordingMax} {formatCountdown(capture.recordingSecondsLeft)}
          </p>
        )}
        {hasCamera && phase === 'ready' && <p className="mx-auto mt-3 max-w-xl text-pretty text-sm">{copy.cameraNote}</p>}
        <p className="mx-auto mt-3 max-w-xl text-pretty text-sm tabular-nums">
          {speechModel.status === 'loading' && `${copy.speechLoading} ${speechModel.percent}%`}
          {speechModel.status === 'ready' && copy.speechReady}
          {speechModel.status === 'off' && copy.speechOff}
        </p>
        <UploadList copy={copy} uploads={capture.uploads} />
      </div>

      <div className="sticky bottom-0 z-10 col-span-full -mx-4 flex flex-col-reverse items-center justify-center gap-3 rounded-b-2xl bg-sidebar p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:flex-row sm:pb-8 lg:col-span-1 lg:mx-0">
        {phase === 'timeUp' ? (
          <Button variant="accent" size="xl" className={primaryButton} onClick={onNext}>
            {isLast ? copy.finish : copy.nextQuestion}
            {isLast ? <Check aria-hidden /> : <ChevronRight aria-hidden />}
          </Button>
        ) : isRecording ? (
          <Button size="xl" className="w-full bg-red-100 text-red-800 hover:bg-red-200 sm:w-auto sm:min-w-64" onClick={capture.stop}>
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
    <ul className="mx-auto mt-3 min-h-6 max-w-xl space-y-1 text-sm">
      {Object.entries(uploads).map(([number, status]) => (
        <li key={number} className={cn('flex items-start justify-center gap-2', status === 'lost' && 'font-medium text-red-200')}>
          {status === 'lost'
            ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            : <CloudUpload className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
          <span>{copy.questionLabel} {number}: {text[status]}</span>
        </li>
      ))}
    </ul>
  );
}
