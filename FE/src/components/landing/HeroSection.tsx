import { useLanguage } from '@/contexts/LanguageContext';
import { locateQuote } from '@/lib/quote';
import { getLandingCopy } from './copy';
import { PrimaryCta } from './PrimaryCta';

/** One detail of a review, seen from very close: the sentence and the score it earned. The section below shows the whole answer. */
export const HeroSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);
  const [start, end] = locateQuote(copy.quote, copy.answer)!;

  return (
    <section className="pt-28 text-foreground lg:pt-36">
      {/* No entrance animation here: this text is the largest paint of the page. */}
      <div className="container mx-auto px-4 text-center sm:px-6 lg:px-8">
        <h1 className="mx-auto max-w-5xl text-balance font-display text-[clamp(2.5rem,6vw,5.5rem)] font-bold leading-[1.08] tracking-[-0.03em]">
          {copy.headline}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">{copy.lead}</p>
        <div className="mt-8">
          <PrimaryCta />
        </div>
      </div>

      <figure aria-label={copy.room} className="mx-4 mt-14 overflow-hidden rounded-[1.75rem] bg-secondary pb-12 pt-10 text-center sm:mx-6 lg:mx-8 lg:mt-20 lg:pb-20 lg:pt-16">
        <figcaption className="px-4 text-pretty text-muted-foreground">{copy.sample}. {copy.roomQuestion}</figcaption>
        <div className="mt-8 font-display font-semibold leading-[1.3] tracking-tight text-[clamp(2rem,10.5vw,4rem)] sm:text-[min(4.6vw,5.5rem)]">
          {/* The end of the sentence before, cut off by the edge of the screen. */}
          <p aria-hidden className="flex justify-center whitespace-nowrap text-foreground/50">{copy.answer.slice(0, start).trim().split(' ').slice(-9).join(' ')}</p>
          <p className="px-2 sm:whitespace-nowrap">
            <span className="box-decoration-clone bg-marker px-[0.15em] text-ink">{copy.answer.slice(start, end)}.</span>
          </p>
        </div>
        <p className="mt-8 flex flex-wrap items-baseline justify-center gap-x-4 px-4">
          <span className="text-muted-foreground">{copy.roomScore}</span>
          <strong className="font-display text-6xl font-semibold leading-none tracking-tight lg:text-7xl">
            6.5<span className="text-3xl text-muted-foreground">/10</span>
          </strong>
        </p>
      </figure>
    </section>
  );
};
