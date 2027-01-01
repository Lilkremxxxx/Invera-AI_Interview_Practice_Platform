import { useRef } from 'react';

import { InterviewerOrb } from '@/components/orb/InterviewerOrb';
import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { PrimaryCta } from './PrimaryCta';
import { SampleTag } from './SampleTag';

const SAMPLE_LOUDNESS = 0.35;
const ORB_SIZE = 176;

export const HeroSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);
  const level = useRef(SAMPLE_LOUDNESS);

  return (
    <section className="container mx-auto grid items-center gap-10 px-4 pb-16 pt-28 sm:px-6 lg:min-h-[min(100svh,56rem)] lg:grid-cols-[5fr_6fr] lg:gap-16 lg:px-8 lg:pt-24">
      {/* No entrance animation here: this text is the largest paint of the page. */}
      <div>
        <h1 className="text-balance text-4xl font-extrabold leading-[1.15] text-foreground sm:text-5xl xl:text-6xl">{copy.headline}</h1>
        <p className="mb-8 mt-5 max-w-xl text-lg leading-8 text-muted-foreground">{copy.lead}</p>
        <PrimaryCta />
      </div>

      <figure aria-label={copy.room} className="overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex items-center justify-between px-5 pt-5 text-sm sm:px-8 sm:pt-6">
          <span className="tabular-nums">{copy.roomProgress}</span>
          <SampleTag>{copy.sample}</SampleTag>
        </div>
        <div className="flex flex-col items-center px-5 pb-8 pt-6 text-center sm:px-8">
          <p className="max-w-md text-balance text-xl font-semibold leading-8 text-white sm:text-2xl sm:leading-9">{copy.roomQuestion}</p>
          <div className="my-6">
            <InterviewerOrb state="listening" level={level} size={ORB_SIZE} />
          </div>
          <p className="text-sm">{copy.roomListening}</p>
        </div>
        <div className="border-t border-sidebar-border bg-sidebar-accent p-5 sm:px-8 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">{copy.roomCaption}</p>
            <p className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-sidebar">
              {copy.roomScore} <strong className="tabular-nums">6.5/10</strong>
            </p>
          </div>
          <p className="mt-3 leading-7 text-white">{copy.answer}</p>
        </div>
      </figure>
    </section>
  );
};
