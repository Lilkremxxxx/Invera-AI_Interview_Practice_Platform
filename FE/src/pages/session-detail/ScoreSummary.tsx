import { Clock, Target } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import type { SessionDetail } from '@/lib/api';
import { getScoreBgClass, getScoreTextClass } from '@/lib/score';
import { cn } from '@/lib/utils';
import type { ReviewCopy } from './copy';
import { overallScore, type ReviewState } from './review-model';

export function ScoreSummary({ session, state, copy }: { session: SessionDetail; state: ReviewState; copy: ReviewCopy }) {
  const { value, scored, total } = overallScore(session);
  const answered = session.question_count ? `${total}/${session.question_count}` : total;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card>
        <CardContent className="p-6 text-center">
          <p data-testid="overall-score">
            {value == null ? (
              <span className="text-xl font-semibold">{state === 'partial' ? copy.notScored : copy.noScore}</span>
            ) : (
              <span className={cn('mx-auto mb-3 flex h-12 w-fit min-w-12 items-center justify-center rounded-xl px-2 text-xl font-bold tabular-nums', getScoreBgClass(value), getScoreTextClass(value))}>
                {value.toFixed(1)}
              </span>
            )}
          </p>
          <p className="text-sm text-muted-foreground">{copy.averageScore} /10</p>
          {value != null && scored < total && <p className="mt-2 text-sm">{copy.provisional}</p>}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10">
            <Target className="h-6 w-6 text-accent" aria-hidden />
          </div>
          <p className="text-2xl font-bold tabular-nums text-foreground">{answered}</p>
          <p className="text-sm text-muted-foreground">{copy.answered}</p>
          <p className="mt-2 text-sm text-muted-foreground">{copy.scored}: {scored}/{total}</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-info/10">
            <Clock className="h-6 w-6 text-info" aria-hidden />
          </div>
          <p className="text-2xl font-bold capitalize text-foreground">{session.mode === 'voice' ? copy.voice : session.mode}</p>
          <p className="text-sm text-muted-foreground">{copy.mode}</p>
        </CardContent>
      </Card>
    </div>
  );
}
