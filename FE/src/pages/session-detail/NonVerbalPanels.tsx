import { lazy, Suspense } from 'react';

import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import type { AnswerOut, QuestionOut } from '@/lib/api';
import { buildTelemetryImprovementSummary, buildTelemetryProgressSeries } from '@/lib/interview-progress';
import type { ReviewCopy } from './copy';
import { averageCameraTelemetry } from './review-model';
import { ReviewSection } from './ReviewSection';

const ProgressChart = lazy(() => import('./ProgressChart'));

const signed = (value: number, unit = '') => `${value > 0 ? '+' : ''}${value}${unit}`;

function ProgressPanel({ questions, answers, copy }: { questions: QuestionOut[]; answers: AnswerOut[]; copy: ReviewCopy }) {
  const points = buildTelemetryProgressSeries(answers, questions.map(({ id }) => id));
  if (points.length === 0) return null;
  const { gazeDelta, postureDelta, confidenceDelta, fillersDelta } = buildTelemetryImprovementSummary(points);

  return (
    <ReviewSection title={copy.progressTitle}>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="h-72" role="img" aria-label={`${copy.progressTitle}: ${copy.gaze}, ${copy.confidence}`}>
          <Suspense fallback={<Skeleton className="h-full motion-reduce:animate-none" />}>
            <ProgressChart points={points} copy={copy} />
          </Suspense>
        </div>
        <div>
          <h3 className="font-semibold text-foreground">{copy.progressInsight}</h3>
          <dl className="mt-2 divide-y divide-border">
            {[
              [copy.gaze, signed(gazeDelta, '%')],
              [copy.posture, signed(postureDelta, '%')],
              [copy.confidence, signed(confidenceDelta, '%')],
              [copy.fillers, signed(fillersDelta)],
            ].map(([label, delta]) => (
              <div key={label} className="flex justify-between gap-4 py-2">
                <dt className="text-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums text-foreground">{delta}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">{copy.progressHint}</p>
        </div>
      </div>
    </ReviewSection>
  );
}

function CameraPanel({ answers, copy }: { answers: AnswerOut[]; copy: ReviewCopy }) {
  const averages = averageCameraTelemetry(answers);
  if (!averages) return null;
  const { confidence, gaze, smile, posture, stability, handGestures } = averages;
  const gestureUse = handGestures > 15 ? copy.handGesturesRich : handGestures > 5 ? copy.handGesturesModerate : copy.handGesturesFew;

  return (
    <ReviewSection title={copy.cameraTitle}>
      <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
        {[
          { label: copy.confidence, value: confidence, hint: copy.confidenceHint },
          { label: copy.gaze, value: gaze, hint: copy.gazeHint },
          { label: copy.smile, value: smile, hint: copy.smileHint },
          { label: copy.posture, value: posture, hint: copy.postureHint },
          { label: copy.stability, value: stability, hint: copy.stabilityHint },
        ].map(({ label, value, hint }) => (
          <div key={label}>
            <dt className="text-foreground">{label}</dt>
            <dd>
              <span className="text-2xl font-bold tabular-nums text-foreground">{value}%</span>
              <Progress aria-hidden value={value} className="my-2 h-1.5" />
              <span className="text-sm text-muted-foreground">{hint}</span>
            </dd>
          </div>
        ))}
        <div>
          <dt className="text-foreground">{copy.handGestures}</dt>
          <dd>
            <span className="text-2xl font-bold tabular-nums text-foreground">{handGestures}</span>
            <span className="mt-2 block text-sm text-muted-foreground">{gestureUse}</span>
          </dd>
        </div>
      </dl>
    </ReviewSection>
  );
}

export function NonVerbalPanels({ questions, answers, mode, copy }: {
  questions: QuestionOut[];
  answers: AnswerOut[];
  mode: string;
  copy: ReviewCopy;
}) {
  return (
    <>
      <ProgressPanel questions={questions} answers={answers} copy={copy} />
      {mode === 'camera' && <CameraPanel answers={answers} copy={copy} />}
    </>
  );
}
