import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { PrimaryCta } from './PrimaryCta';

export const CTASection = () => {
  const { language } = useLanguage();
  return (
    <section className="text-foreground">
      <div className="container mx-auto flex flex-col items-center gap-10 px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-32">
        <h2 className="max-w-4xl text-balance font-display text-[clamp(2.5rem,6vw,5.5rem)] font-bold leading-[1.1] tracking-[-0.03em]">
          {getLandingCopy(language).closing}
        </h2>
        <PrimaryCta />
      </div>
    </section>
  );
};
