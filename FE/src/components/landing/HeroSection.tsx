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
    <section className="bg-[hsl(172_66%_45%)] pt-28 text-sidebar lg:pt-32">
      {/* No entrance animation here: this text is the largest paint of the page. */}
      <div className="container mx-auto px-4 text-center sm:px-6 lg:px-8">
        <h1 className="mx-auto max-w-5xl text-balance font-display text-[clamp(2.5rem,6vw,5.5rem)] font-extrabold leading-[1.08] tracking-[-0.025em] [font-stretch:112%]">
          {copy.headline}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-8">{copy.lead}</p>
        <div className="mt-8">
          <PrimaryCta />
        </div>
      </div>

      <figure aria-label={copy.room} className="mt-14 overflow-hidden bg-sidebar pb-12 pt-10 text-center text-white lg:mt-16 lg:pb-16 lg:pt-14">
        <figcaption className="px-4 text-pretty">{copy.sample}. {copy.roomQuestion}</figcaption>
        <div className="mt-8 font-display font-bold leading-[1.3] tracking-tight text-[clamp(2.6rem,12.5vw,4rem)] sm:text-[5.4vw]">
          {/* The end of the sentence before, cut off by the edge of the screen. */}
          <p aria-hidden className="flex justify-center whitespace-nowrap text-white/40">{copy.answer.slice(0, start).trim().split(' ').slice(-9).join(' ')}</p>
          <p className="px-2 sm:whitespace-nowrap">
            <span className="box-decoration-clone bg-marker px-[0.15em] text-sidebar">{copy.answer.slice(start, end)}.</span>
          </p>
        </div>
        <p className="mt-8 flex flex-wrap items-baseline justify-center gap-x-4 px-4">
          <span>{copy.roomScore}</span>
          <strong className="font-display text-6xl font-extrabold leading-none tracking-tight text-marker [font-stretch:112%] lg:text-7xl">
            6.5<span className="text-3xl">/10</span>
          </strong>
        </p>
      </figure>
    </section>
  );
};
