import { Info, Loader2 } from 'lucide-react';

import { StructuredFeedback } from '@/components/feedback/StructuredFeedback';
import { Progress } from '@/components/ui/progress';
import { getLocalizedQuestionCategory } from '@/lib/api';
import { difficulties } from '@/lib/mock-data';
import { formatScore, toScoreProgress } from '@/lib/score';
import { cn } from '@/lib/utils';
import type { ReviewCopy } from './copy';
import type { ReviewLanguage, ReviewTurn } from './review-model';
import { ReviewSection } from './ReviewSection';
import { Transcript, type Highlight } from './Transcript';

function TurnOutcome({ turn, language, copy }: { turn: ReviewTurn; language: ReviewLanguage; copy: ReviewCopy }) {
  switch (turn.status) {
    case 'pending':
      return (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden />
          {copy.pendingAnswer}
        </p>
      );
    case 'failed':
      return <p className="text-sm font-medium text-foreground">{turn.transcript ? copy.failedAnswer : copy.failedTranscript}</p>;
    case 'unanswered': // only a follow-up, and the interview room never asks those
      return <p className="text-sm text-muted-foreground">{copy.practiseSuggested}</p>;
    case 'scored':
      // The headings follow the page, also when the feedback itself is in the other language.
      return <StructuredFeedback feedback={{ ...turn.feedback!, language }} hideCriteria />;
  }
}

function Turn({ turn, language, copy, highlight }: {
  turn: ReviewTurn;
  language: ReviewLanguage;
  copy: ReviewCopy;
  highlight: Highlight | null;
}) {
  const { question, questionText, isFollowUp, number, score, estimated, status, transcript } = turn;
  const headingId = `turn-${turn.key}`;
  return (
    <li aria-labelledby={headingId} className={cn('space-y-3 border-b border-border pb-8 last:border-b-0', isFollowUp && 'ml-4 border-l-2 pl-4 sm:ml-8')}>
      <div className="flex items-start justify-between gap-4">
        <h3 id={headingId} className="text-base font-semibold leading-7 text-foreground">
          {status === 'unanswered' ? copy.suggestedQuestion : isFollowUp ? copy.followUp : copy.questionNumber(number)}
          {questionText && `. ${questionText}`}
        </h3>
        {status !== 'unanswered' && (
          <p className={cn('shrink-0 tabular-nums leading-7', score === null ? 'text-sm text-muted-foreground' : 'text-lg font-bold text-foreground')}>
            {score !== null ? formatScore(score) : status === 'failed' ? copy.notScored : copy.noScore}
          </p>
        )}
      </div>
      {score !== null && <Progress aria-hidden value={toScoreProgress(score)} className="h-1.5" />}
      {estimated && (
        <p className="flex gap-2 text-sm text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {copy.estimatedScore}
        </p>
      )}
      {question && (
        <p className="text-sm text-muted-foreground">
          {difficulties.find(({ id }) => id === question.difficulty)?.name[language] ?? question.difficulty} • {getLocalizedQuestionCategory(question, language)}
        </p>
      )}
      {(transcript || status === 'scored') && (
        <div>
          <p className="text-sm text-muted-foreground">{copy.yourAnswer}</p>
          <Transcript text={transcript || copy.noTranscript} highlight={highlight} />
        </div>
      )}
      <TurnOutcome turn={turn} language={language} copy={copy} />
    </li>
  );
}

export function AnswerTimeline({ turns, language, copy, highlight }: {
  turns: ReviewTurn[];
  language: ReviewLanguage;
  copy: ReviewCopy;
  highlight: Highlight | null;
}) {
  return (
    <ReviewSection title={copy.timeline}>
      <ol aria-label={copy.timeline} className="space-y-8">
        {turns.map((turn) => (
          <Turn key={turn.key} turn={turn} language={language} copy={copy} highlight={highlight?.turnKey === turn.key ? highlight : null} />
        ))}
      </ol>
    </ReviewSection>
  );
}
