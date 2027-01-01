import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { SectionTitle } from './SectionTitle';
import { SpokenAnswer } from './SpokenAnswer';

export const PractiseSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);
  const figure = useRef<HTMLElement>(null);
  const [plays, setPlays] = useState(0);

  // Plays once by itself, when it comes into view.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setPlays((count) => count + 1);
    }, { threshold: 0.25 });
    observer.observe(figure.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="bg-sidebar py-20 text-sidebar-foreground lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle title={copy.practise} body={copy.practiseBody} className="[&_h2]:text-white" />
        <figure ref={figure} className="mt-14">
          <figcaption className="flex flex-wrap items-center gap-x-6 gap-y-1">
            {copy.sample}. {copy.roomCaption}
            <button
              type="button"
              onClick={() => setPlays(plays + 1)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marker motion-reduce:hidden"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              {copy.replay}
            </button>
          </figcaption>
          <div key={`${language}-${plays}`} className={plays ? 'landing-playing mt-6' : 'mt-6'}>
            <SpokenAnswer text={copy.answer} fillers={copy.fillers} />
          </div>
        </figure>

        <div className="mt-16 grid gap-x-16 gap-y-10 sm:grid-cols-2 lg:grid-cols-[auto_auto_1fr]">
          {copy.indicators.map(([label, value, unit]) => (
            <dl key={label}>
              <dt>{label}</dt>
              <dd className="mt-2">
                <span className="font-display text-7xl font-extrabold leading-none tabular-nums tracking-tight text-white">{value}</span> {unit}
              </dd>
            </dl>
          ))}
          <p className="self-end text-pretty font-display text-2xl font-semibold leading-snug text-white sm:col-span-2 lg:col-span-1">
            <span className="mb-2 block font-sans text-base font-normal text-sidebar-foreground">{copy.followUp}</span>
            {copy.followUpSample}
          </p>
        </div>
      </div>
    </section>
  );
};
