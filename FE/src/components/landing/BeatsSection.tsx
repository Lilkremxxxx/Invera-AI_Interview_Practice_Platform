import { CornerDownRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { LevelBadge } from '@/components/feedback/LevelBadge';
import { useLanguage } from '@/contexts/LanguageContext';
import { levels, questionCounts, roles, sessionMajors } from '@/lib/mock-data';
import { locateQuote } from '@/lib/quote';
import { cn } from '@/lib/utils';
import { Transcript, type Highlight } from '@/pages/session-detail/Transcript';
import { getLandingCopy } from './copy';
import { SampleTag } from './SampleTag';

function Beat({ number, title, body, dark, children }: {
  number: number;
  title: string;
  body: string;
  dark?: boolean;
  children: ReactNode;
}) {
  return (
    <li className={cn('py-16 lg:py-24', number === 1 && 'pt-10 lg:pt-12', dark && 'bg-sidebar text-sidebar-foreground')}>
      <div className="container mx-auto grid gap-10 px-4 sm:px-6 lg:grid-cols-[20rem_1fr] lg:gap-20 lg:px-8">
        <div>
          <h3 className={cn('font-display text-4xl font-extrabold tracking-tight [font-stretch:112%] lg:text-5xl', dark ? 'text-white' : 'text-foreground')}>
            <span className={cn('block tabular-nums', dark ? 'text-marker' : 'text-teal-700 dark:text-accent')}>{number}</span>
            {title}
          </h3>
          <p className={cn('mt-4 max-w-md text-pretty leading-7', !dark && 'text-muted-foreground')}>{body}</p>
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </li>
  );
}

/** The sample answer with every filler word underlined. */
function FillerWords({ text, fillers }: { text: string; fillers: string[] }) {
  return (
    <p className="text-pretty font-display text-2xl font-medium leading-[1.55] text-white lg:text-[2rem]">
      {text.split(/([\p{L}\p{M}]+)/u).map((part, index) =>
        fillers.includes(part.toLowerCase())
          ? <span key={index} className="text-marker underline decoration-wavy decoration-2 underline-offset-8">{part}</span>
          : part)}
    </p>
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
    <section id="features" className="scroll-mt-16">
      <h2 className="container mx-auto px-4 pt-16 text-lg font-semibold text-muted-foreground sm:px-6 lg:px-8 lg:pt-20">{copy.beats}</h2>
      <ol>
        <Beat number={1} title={copy.prepare} body={copy.prepareBody(roles.length, questionCounts.join(', '))}>
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
            {sessionMajors.map((major, index) => (
              <div key={major.id} className={cn(index === 0 && 'sm:row-span-2')}>
                <h4 className="mb-3 text-sm font-semibold text-teal-800 dark:text-accent">{major.name[language]}</h4>
                <ul className="font-display text-lg font-semibold leading-relaxed text-foreground sm:text-xl sm:leading-[1.65]">
                  {roles.filter((role) => role.major === major.id).map((role) => <li key={role.id}>{role.name[language]}</li>)}
                </ul>
              </div>
            ))}
            <div className="sm:col-span-2 xl:col-start-2">
              <h4 className="mb-3 text-sm font-semibold text-teal-800 dark:text-accent">{copy.levels}</h4>
              <ol className="flex items-end gap-1.5">
                {levels.map((level, index) => (
                  <li
                    key={level.id}
                    className="flex min-w-0 flex-1 items-end rounded-t-md bg-accent p-2 text-xs font-semibold text-sidebar sm:p-3 sm:text-sm"
                    style={{ height: `${3.5 + index * 1.25}rem` }}
                  >
                    {level.name[language]}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Beat>

        <Beat number={2} title={copy.practise} body={copy.practiseBody} dark>
          <SampleTag>{copy.sample}</SampleTag>
          <div className="mt-5">
            <FillerWords text={copy.answer} fillers={copy.fillers} />
          </div>
          <div className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-[auto_auto_1fr] md:gap-12">
            {copy.indicators.map(([label, value, unit]) => (
              <dl key={label}>
                <dt className="text-sm">{label}</dt>
                <dd className="mt-1 whitespace-nowrap text-sm">
                  <span className="font-display text-6xl font-extrabold tabular-nums tracking-tight text-white">{value}</span> {unit}
                </dd>
              </dl>
            ))}
            <p className="col-span-2 self-end rounded-2xl md:col-span-1 rounded-bl-none bg-accent p-5 font-display text-xl font-semibold leading-snug text-sidebar">
              <span className="mb-1 block font-sans text-sm font-medium">{copy.followUp}</span>
              {copy.followUpSample}
            </p>
          </div>
        </Beat>

        <Beat number={3} title={copy.review} body={copy.reviewBody}>
          <SampleTag>{copy.sample}</SampleTag>
          <div className="mt-5 grid gap-10 xl:grid-cols-2 xl:gap-14">
            <ul className="divide-y divide-border border-y border-border">
              {copy.criteria.map(([name, level], index) => (
                <li key={name} className="py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="font-semibold text-foreground">{name}</h4>
                    <LevelBadge level={level} language={language} />
                  </div>
                  {index === copy.quotedCriterion && (
                    <>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.criterionComment}</p>
                      <button
                        type="button"
                        onClick={showQuote}
                        className="mt-3 block min-h-11 w-full rounded-lg bg-marker px-4 py-3 text-left font-medium text-sidebar transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        {copy.quote}
                        <span className="mt-1 flex items-center gap-1 text-sm underline underline-offset-4">
                          <CornerDownRight className="h-4 w-4 shrink-0" aria-hidden />
                          {copy.showQuote}
                        </span>
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <div className="xl:pt-3.5 [&_mark]:bg-marker [&_p:last-child]:font-display [&_p:last-child]:text-2xl [&_p:last-child]:font-medium [&_p:last-child]:leading-[1.6]">
              <p className="mb-3 text-sm text-muted-foreground">{copy.roomCaption}</p>
              <Transcript text={copy.answer} highlight={highlight?.turnKey === language ? highlight : null} />
            </div>
          </div>
        </Beat>
      </ol>
    </section>
  );
};
