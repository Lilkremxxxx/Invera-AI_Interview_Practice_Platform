import { RotateCcw } from 'lucide-react';
import { useState, type CSSProperties } from 'react';

import { useLanguage } from '@/contexts/LanguageContext';
import { locateQuote } from '@/lib/quote';
import { getLandingCopy } from './copy';
import { PrimaryCta } from './PrimaryCta';
import { SampleTag } from './SampleTag';
import { SpokenAnswer } from './SpokenAnswer';

export const HeroSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);
  const [plays, setPlays] = useState(0);
  const quote = locateQuote(copy.quote, copy.answer);
  const timing = {
    '--words': copy.answer.split(' ').length,
    '--quote-start': copy.answer.slice(0, quote?.[0] ?? 0).split(' ').length - 1,
  } as CSSProperties;

  return (
    // The last stripe of the section has the colour of the next one, so the panel hangs over the edge.
    <section className="bg-[linear-gradient(to_bottom,hsl(172_66%_45%)_calc(100%-7rem),hsl(var(--background))_calc(100%-7rem))] pt-24 text-sidebar lg:pt-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* No entrance animation here: this text is the largest paint of the page. */}
        <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1fr_23rem]">
          <h1 className="text-balance font-display text-[clamp(2.75rem,7vw,6.5rem)] font-extrabold leading-[1.08] tracking-[-0.03em] [font-stretch:112%]">
            {copy.headline}
          </h1>
          <div className="lg:pb-3">
            <p className="mb-6 max-w-xl text-pretty text-lg leading-7">{copy.lead}</p>
            <PrimaryCta />
          </div>
        </div>

        <figure aria-label={copy.room} className="mt-10 rounded-3xl bg-sidebar p-5 text-sidebar-foreground sm:p-8 lg:mt-12 lg:p-10">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
            <p className="max-w-3xl text-pretty text-lg leading-7 sm:pt-2">
              <span className="mr-3 tabular-nums text-accent">{copy.roomProgress}</span>
              {copy.roomQuestion}
            </p>
            <div className="-mr-3 flex items-center gap-2">
              <SampleTag>{copy.sample}</SampleTag>
              <button
                type="button"
                onClick={() => setPlays(plays + 1)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marker motion-reduce:hidden"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                {copy.replay}
              </button>
            </div>
          </div>

          <div key={`${language}-${plays}`} style={timing}>
            <div className="my-6 lg:my-7">
              <SpokenAnswer text={copy.answer} quote={quote} />
            </div>
            <div className="landing-score flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <p className="max-w-lg text-pretty leading-7">{copy.criterionComment}</p>
              <p className="flex items-baseline gap-3">
                <span className="text-sm">{copy.roomScore}</span>
                <strong className="font-display text-5xl font-extrabold leading-none tracking-tight text-marker [font-stretch:112%]">
                  6.5<span className="text-2xl">/10</span>
                </strong>
              </p>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
};
