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
    <section id="pricing" className="container mx-auto scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8">
      <h2 className="text-3xl font-bold text-foreground md:text-4xl">{copy.pricing}</h2>
      <p className="mt-3 text-muted-foreground">{copy.pricingBody}</p>
      <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {pricingPlans.map((plan) => (
          <li key={plan.id} className="border-t-2 border-foreground pt-5">
            <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
            <p className="mt-2 text-foreground">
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
              {[plan.priceMonth ? copy.sessions(plan.sessionsPerMonth) : copy.trialSessions, ...copy.planFeatures[plan.id]].map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-teal-800 dark:text-accent" aria-hidden />
                  {feature}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
};
