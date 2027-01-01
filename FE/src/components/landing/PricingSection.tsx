import { Check } from 'lucide-react';

import { useLanguage } from '@/contexts/LanguageContext';
import { pricingPlans } from '@/lib/mock-data';
import { getLandingCopy } from './copy';

const formatVnd = (amount: number, language: 'vi' | 'en') =>
  language === 'vi' ? `${amount.toLocaleString('vi-VN')} đ` : `${amount.toLocaleString('en-US')} VND`;

export const PricingSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);

  return (
    <section id="pricing" className="scroll-mt-16 bg-accent/10 py-16 lg:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
      <h2 className="font-display text-4xl font-extrabold tracking-tight text-foreground [font-stretch:112%] lg:text-5xl">{copy.pricing}</h2>
      <p className="mt-3 text-muted-foreground">{copy.pricingBody}</p>
      <ul className="mt-12 grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
        {pricingPlans.map((plan) => (
          <li key={plan.id}>
            {/* One bar for each session. */}
            <div aria-hidden className="flex h-16 items-end gap-1.5">
              {Array.from({ length: plan.priceMonth ? plan.sessionsPerMonth : 1 }, (_, index) => (
                <span key={index} className="w-2.5 rounded-full bg-accent" style={{ height: `${55 + 45 * Math.abs(Math.sin(index * 2.1 + 1))}%` }} />
              ))}
            </div>
            <p className="mt-4 text-sm font-semibold text-teal-800 dark:text-accent">
              {plan.priceMonth ? copy.sessions(plan.sessionsPerMonth) : copy.trialSessions}
            </p>
            <h3 className="mt-5 font-display text-2xl font-extrabold text-foreground [font-stretch:112%]">{plan.name}</h3>
            <p className="mt-1 text-foreground">
              {plan.priceMonth ? (
                <>
                  <span className="text-2xl font-bold tabular-nums">{formatVnd(plan.priceMonth, language)}</span> {copy.perMonth}
                </>
              ) : (
                <span className="text-2xl font-bold">{copy.free}</span>
              )}
            </p>
            <p className="min-h-6 text-sm tabular-nums text-muted-foreground">
              {plan.priceYear > 0 && copy.perYear(formatVnd(plan.priceYear, language))}
            </p>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-foreground">
              {copy.planFeatures[plan.id].map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-teal-800 dark:text-accent" aria-hidden />
                  {feature}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
};
