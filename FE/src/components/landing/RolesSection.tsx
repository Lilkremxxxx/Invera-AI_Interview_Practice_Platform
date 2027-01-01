import { useLanguage } from '@/contexts/LanguageContext';
import { levels, questionCounts, roles, sessionMajors } from '@/lib/mock-data';
import { cn } from '@/lib/utils';
import { getLandingCopy } from './copy';
import { SectionTitle } from './SectionTitle';

export const RolesSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);

  return (
    <section className="bg-secondary py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle title={copy.prepare(roles.length)} body={copy.prepareBody(questionCounts.join(', '))} />
        <div className="mt-14 grid gap-x-12 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
          {sessionMajors.map((major, index) => (
            <div key={major.id} className={cn(index === 0 && 'sm:row-span-2')}>
              <h3 className="mb-3 text-muted-foreground">{language === 'vi' ? `Ngành ${major.name.vi.toLowerCase()}` : major.name.en}</h3>
              <ul className="font-display text-xl font-semibold leading-[1.75] text-foreground sm:text-2xl sm:leading-[1.7]">
                {roles.filter((role) => role.major === major.id).map((role) => <li key={role.id} className="text-balance">{role.name[language]}</li>)}
              </ul>
            </div>
          ))}
          <div className="sm:col-span-2 xl:col-start-2">
            <h3 className="mb-3 text-muted-foreground">{copy.levels}</h3>
            <ol className="flex items-end gap-1.5">
              {levels.map((level, index) => (
                <li
                  key={level.id}
                  className="flex min-w-0 flex-1 items-end rounded-t-xl bg-foreground/10 p-2 text-xs font-semibold text-foreground sm:p-3 sm:text-base"
                  style={{ height: `${3.5 + index * 1.5}rem` }}
                >
                  {level.name[language]}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
};
