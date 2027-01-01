import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { PrimaryCta } from './PrimaryCta';

export const CTASection = () => {
  const { language } = useLanguage();
  return (
    <section className="bg-sidebar text-sidebar-foreground">
      <div className="container mx-auto flex flex-col gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <h2 className="max-w-xl text-balance text-3xl font-bold text-white md:text-4xl">{getLandingCopy(language).closing}</h2>
        <PrimaryCta />
      </div>
    </section>
  );
};
