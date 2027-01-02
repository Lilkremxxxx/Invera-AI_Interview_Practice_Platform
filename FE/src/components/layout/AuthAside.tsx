import { Link } from 'react-router-dom';

import { getLandingCopy } from '@/components/landing/copy';
import { BrandIcon } from '@/components/layout/BrandIcon';
import { useLanguage } from '@/contexts/LanguageContext';

/** The half of the sign-in pages next to the form: one sentence from the sample answer and its score. */
export function AuthAside({ title, body }: { title: string; body: string }) {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);

  return (
    <aside className="hidden flex-1 flex-col justify-between gap-12 bg-secondary p-12 text-foreground lg:flex xl:p-16">
      <Link to="/" className="flex items-center gap-2.5 self-start rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <BrandIcon className="h-10 w-10" />
        <span className="text-2xl font-bold">invera</span>
      </Link>
      <figure>
        <p className="font-display text-[clamp(2rem,3.6vw,3.5rem)] font-semibold leading-[1.35] tracking-tight">
          <span className="box-decoration-clone bg-marker px-2 text-ink">{copy.quote.slice(1, -1)}</span>
        </p>
        <figcaption className="mt-4 text-muted-foreground">{copy.sample}. {copy.roomScore}: <strong>6.5/10</strong></figcaption>
      </figure>
      <div className="max-w-md">
        <h2 className="text-balance text-2xl font-bold">{title}</h2>
        <p className="mt-2 text-pretty leading-7 text-muted-foreground">{body}</p>
      </div>
    </aside>
  );
}
