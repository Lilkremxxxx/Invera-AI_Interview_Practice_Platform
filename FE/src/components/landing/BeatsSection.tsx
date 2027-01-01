import { CornerDownRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { LevelBadge } from '@/components/feedback/LevelBadge';
import { useLanguage } from '@/contexts/LanguageContext';
import { levels, questionCounts, roles, sessionMajors } from '@/lib/mock-data';
import { locateQuote } from '@/lib/quote';
import { Transcript, type Highlight } from '@/pages/session-detail/Transcript';
import { getLandingCopy } from './copy';
import { SampleTag } from './SampleTag';

function Beat({ number, title, body, children }: { number: number; title: string; body: string; children: ReactNode }) {
  return (
    <li className="grid gap-6 border-t border-border py-12 md:grid-cols-[2fr_3fr] md:gap-16">
      <div>
        <h3 className="flex items-baseline gap-3 text-2xl font-bold text-foreground">
          <span className="tabular-nums text-teal-800 dark:text-accent">{number}</span>
          {title}
        </h3>
        <p className="mt-3 max-w-md leading-7 text-muted-foreground">{body}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

export const BeatsSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  const showQuote = () => {
    const range = locateQuote(copy.quote, copy.answer);
    if (range) setHighlight({ turnKey: language, range });
  };

  return (
    <section id="features" className="scroll-mt-24 bg-muted/40 py-16">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="mb-10 text-3xl font-bold text-foreground md:text-4xl">{copy.beats}</h2>
        <ol>
          <Beat number={1} title={copy.prepare} body={copy.prepareBody(roles.length, questionCounts.join(', '))}>
            <dl className="space-y-4">
              {sessionMajors.map((major) => (
                <div key={major.id} className="grid gap-1 sm:grid-cols-[7rem_1fr]">
                  <dt className="font-semibold text-foreground">{major.name[language]}</dt>
                  <dd className="leading-7 text-foreground">
                    {roles.filter((role) => role.major === major.id).map((role) => role.name[language]).join(', ')}
                  </dd>
                </div>
              ))}
              <div className="grid gap-1 sm:grid-cols-[7rem_1fr]">
                <dt className="font-semibold text-foreground">{copy.levels}</dt>
                <dd className="leading-7 text-foreground">{levels.map((level) => level.name[language]).join(', ')}</dd>
              </div>
            </dl>
          </Beat>

          <Beat number={2} title={copy.practise} body={copy.practiseBody}>
            <SampleTag>{copy.sample}</SampleTag>
            <dl className="mt-2 divide-y divide-border">
              {copy.indicators.map(([label, value, unit]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-foreground">{label}</dt>
                  <dd className="text-sm text-muted-foreground">
                    <span className="text-xl font-bold tabular-nums text-foreground">{value}</span> {unit}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 border-l-2 border-accent pl-4 leading-7 text-foreground">
              <span className="block text-sm text-muted-foreground">{copy.followUp}</span>
              {copy.followUpSample}
            </p>
          </Beat>

          <Beat number={3} title={copy.review} body={copy.reviewBody}>
            <SampleTag>{copy.sample}</SampleTag>
            <div className="mb-3 mt-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-foreground">{copy.criterion}</h4>
              <LevelBadge level="mixed" language={language} />
            </div>
            <button
              type="button"
              onClick={showQuote}
              className="block min-h-11 w-full rounded-lg border border-border bg-card px-4 py-3 text-left text-foreground hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {copy.quote}
              <span className="mt-1 flex items-center gap-1 text-sm font-medium text-teal-800 underline underline-offset-4 dark:text-accent">
                <CornerDownRight className="h-4 w-4 shrink-0" aria-hidden />
                {copy.showQuote}
              </span>
            </button>
            <p className="my-3 text-sm leading-6 text-foreground">{copy.criterionComment}</p>
            <div className="border-l-2 border-border pl-4">
              <p className="text-sm text-muted-foreground">{copy.roomCaption}</p>
              <Transcript text={copy.answer} highlight={highlight?.turnKey === language ? highlight : null} />
            </div>
          </Beat>
        </ol>
      </div>
    </section>
  );
};
