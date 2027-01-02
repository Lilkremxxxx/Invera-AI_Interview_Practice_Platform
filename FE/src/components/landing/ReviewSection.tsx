import { useState } from 'react';

import { LevelBadge } from '@/components/feedback/LevelBadge';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { getLandingCopy } from './copy';
import { SectionTitle } from './SectionTitle';

/** The whole sample answer. Choosing a criterion marks the words its level rests on. */
export const ReviewSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);
  // Starts on the criterion of the sentence in the hero.
  const [selected, setSelected] = useState(copy.quotedCriterion);
  const { quote, comment } = copy.criteria[selected];
  const start = quote ? copy.answer.indexOf(quote) : 0;
  const end = start + (quote?.length ?? 0);

  return (
    <section id="features" className="scroll-mt-16 py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle title={copy.review} body={copy.reviewBody} />

        <div className="mt-12 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div>
            <p className="text-muted-foreground">{copy.sample}. {copy.roomCaption}</p>
            <p className="mt-4 text-pretty font-display text-[1.7rem] font-medium leading-[1.55] text-foreground sm:text-4xl sm:leading-[1.5]">
              {copy.answer.slice(0, start)}
              {quote && <mark className="box-decoration-clone bg-marker px-1 text-ink">{quote}</mark>}
              {copy.answer.slice(end)}
            </p>
            <p role="status" className="mt-8 max-w-xl text-pretty text-lg leading-8 text-foreground">{comment}</p>
          </div>

          <div>
            <h3 className="font-semibold">{copy.criteriaTitle}</h3>
            <div className="mt-3 flex flex-col gap-1">
              {copy.criteria.map(({ name, level }, index) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={index === selected}
                  onClick={() => setSelected(index)}
                  className={cn(
                    'flex min-h-12 items-center justify-between gap-3 rounded-lg px-4 py-2 text-left font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground',
                    index === selected ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {name}
                  <LevelBadge level={level} language={language} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
