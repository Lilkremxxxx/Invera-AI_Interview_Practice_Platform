import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { PrimaryCta } from './PrimaryCta';

export const CTASection = () => {
  const { language } = useLanguage();
  return (
    <section className="bg-marker text-sidebar">
      <div className="container mx-auto grid items-end gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_auto] lg:px-8 lg:py-28">
        <h2 className="max-w-4xl text-balance font-display text-[clamp(2.5rem,6vw,5.5rem)] font-extrabold leading-[1.1] tracking-[-0.03em] [font-stretch:112%]">
          {getLandingCopy(language).closing}
        </h2>
        <PrimaryCta />
      </div>
    </section>
  );
};
