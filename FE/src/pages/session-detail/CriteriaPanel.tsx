import { ChevronDown, CornerDownRight } from 'lucide-react';

import { LevelBadge } from '@/components/feedback/LevelBadge';
import type { ReviewCopy } from './copy';
import type { CriterionGroup, CriterionMention, ReviewLanguage } from './review-model';
import { ReviewSection } from './ReviewSection';

type OnShow = (mention: CriterionMention) => void;

function Mention({ mention, copy, onShow }: { mention: CriterionMention; copy: ReviewCopy; onShow: OnShow }) {
  const { quote, range, evidence, missing, turn } = mention;
  return (
    <div className="space-y-2 text-sm leading-6">
      {quote && (range ? (
        <button
          type="button"
          onClick={() => onShow(mention)}
          className="block min-h-11 w-full rounded-lg bg-muted px-4 py-3 text-left text-foreground hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <q className="[quotes:none]">{quote}</q>
          <span className="mt-1 flex items-center gap-1 font-medium text-teal-800 underline underline-offset-4 dark:text-accent">
            <CornerDownRight className="h-4 w-4 shrink-0" aria-hidden />
            {copy.seeInAnswer(copy.turn(turn))}
          </span>
        </button>
      ) : (
        <blockquote className="rounded-lg bg-muted px-4 py-3 text-foreground">{quote}</blockquote>
      ))}
      {evidence && <p className="text-foreground">{evidence}</p>}
      {missing && <p className="text-muted-foreground"><strong className="font-medium text-foreground">{copy.missing}:</strong> {missing}</p>}
    </div>
  );
}

function Criterion({ group, language, copy, onShow }: {
  group: CriterionGroup;
  language: ReviewLanguage;
  copy: ReviewCopy;
  onShow: OnShow;
}) {
  const [weakest, ...others] = group.mentions;
  return (
    <li className="space-y-3 border-b border-border pb-6 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground">{group.title}</h3>
        <div className="flex flex-wrap gap-1.5">
          {(['strong', 'mixed', 'weak'] as const).map((level) => group.counts[level] > 0 && (
            <LevelBadge key={level} level={level} language={language} count={others.length ? group.counts[level] : undefined} />
          ))}
        </div>
      </div>
      <Mention mention={weakest} copy={copy} onShow={onShow} />
      {others.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-md text-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {copy.otherAnswers(others.length)}
            <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="mt-2 space-y-5 border-l-2 border-border pl-4">
            {others.map((mention) => (
              <li key={mention.turn.key} className="space-y-2">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground first-letter:uppercase">
                  {copy.turn(mention.turn)}
                  {mention.assessment && <LevelBadge level={mention.assessment} language={language} />}
                </p>
                <Mention mention={mention} copy={copy} onShow={onShow} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export function CriteriaPanel({ groups, upgradeHint, language, copy, onShow }: {
  groups: CriterionGroup[];
  upgradeHint: string | undefined;
  language: ReviewLanguage;
  copy: ReviewCopy;
  onShow: OnShow;
}) {
  return (
    <ReviewSection title={copy.criteria}>
      {groups.length === 0 ? (
        <p className="text-muted-foreground">{copy.criteriaEmpty}</p>
      ) : (
        <ul className="space-y-6">
          {groups.map((group) => <Criterion key={group.key} group={group} language={language} copy={copy} onShow={onShow} />)}
        </ul>
      )}
      {upgradeHint && <p className="mt-6 rounded-lg border border-border bg-card p-4 text-sm text-foreground">{upgradeHint}</p>}
    </ReviewSection>
  );
}
