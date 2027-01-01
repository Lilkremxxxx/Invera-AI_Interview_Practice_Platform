import type { ReviewCopy } from './copy';
import type { speakingStats } from './review-model';
import { ReviewSection } from './ReviewSection';

// Same limits as the live indicator in components/interview/telemetry/TelemetryHud.tsx.
const SLOW_BELOW = 85;
const FAST_ABOVE = 150;

export function SpeakingIndicators({ stats, copy }: { stats: NonNullable<ReturnType<typeof speakingStats>>; copy: ReviewCopy }) {
  const { pace, pauses, fillers } = stats;
  const paceWord = pace === null ? '' : pace < SLOW_BELOW ? copy.paceSlow : pace > FAST_ABOVE ? copy.paceFast : copy.paceSteady;
  const rows = [
    { label: copy.pace, value: pace, note: `${copy.paceUnit}, ${paceWord}` },
    { label: copy.pauses, value: pauses, note: copy.times },
    { label: copy.fillers, value: fillers, note: copy.fillersHint },
  ].filter(({ value }) => value !== null);

  return (
    <ReviewSection title={copy.speaking}>
      <dl className="-mt-4 divide-y divide-border">
        {rows.map(({ label, value, note }) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-foreground">{label}</dt>
            <dd className="text-right text-sm text-muted-foreground">
              <span className="text-lg font-bold tabular-nums text-foreground">{value}</span> {note}
            </dd>
          </div>
        ))}
      </dl>
    </ReviewSection>
  );
}
