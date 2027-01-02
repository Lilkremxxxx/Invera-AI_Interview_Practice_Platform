import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { SectionTitle } from './SectionTitle';

export const DataSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);

  return (
    <section className="py-20 lg:py-28">
      <div className="container mx-auto grid gap-x-16 gap-y-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <SectionTitle title={copy.data} body={copy.dataBody} />
        <dl className="space-y-9">
          {copy.dataItems.map(([name, body]) => (
            <div key={name}>
              <dt className="font-display text-2xl font-bold text-foreground">{name}</dt>
              <dd className="mt-2 max-w-xl text-pretty text-lg leading-8 text-foreground">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};
