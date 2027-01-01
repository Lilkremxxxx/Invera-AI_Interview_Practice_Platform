import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pricingPlans } from '@/lib/mock-data';
import { pricingPlanContent } from '@/lib/pricing-content';

type PricingLanguage = 'vi' | 'en';
type BillingPeriod = 'month' | 'year';
type PricingPlanId = 'free' | 'basic' | 'pro' | 'premium';

type PricingComparisonSheetProps = {
  language: PricingLanguage;
  billingPeriod: BillingPeriod;
  mode?: 'landing' | 'upgrade';
  currentPlanTier?: PricingPlanId | null;
  loadingPlanId?: PricingPlanId | null;
  onSelectPlan?: (planId: PricingPlanId) => void;
  getActionLabel?: (planId: PricingPlanId, isCurrent: boolean) => string;
};

type ComparisonRow = {
  key: string;
  label: { vi: string; en: string };
  values: Record<PricingPlanId, { vi: string; en: string }>;
  emphasized?: boolean;
};

// Each row matches a rule the backend enforces (plans.py, scoring.py, sessions.py), or a feature every plan has.
const comparisonRows: ComparisonRow[] = [
  {
    key: 'price',
    label: { vi: 'Giá / tháng', en: 'Price / month' },
    values: {
      free: { vi: '0đ', en: '0đ' },
      basic: { vi: '99.000đ', en: '99,000 VND' },
      pro: { vi: '199.000đ', en: '199,000 VND' },
      premium: { vi: '299.000đ', en: '299,000 VND' },
    },
    emphasized: true,
  },
  {
    key: 'sessions',
    label: { vi: 'Số phiên mỗi 30 ngày', en: 'Sessions every 30 days' },
    values: {
      free: { vi: '1 phiên, một lần', en: '1 session, once' },
      basic: { vi: '5 phiên', en: '5 sessions' },
      pro: { vi: '8 phiên', en: '8 sessions' },
      premium: { vi: '12 phiên', en: '12 sessions' },
    },
  },
  {
    key: 'extra-session',
    label: { vi: 'Phiên thêm', en: 'Extra session' },
    values: {
      free: { vi: '35.000đ/phiên', en: '35,000 VND/session' },
      basic: { vi: '35.000đ/phiên', en: '35,000 VND/session' },
      pro: { vi: '30.000đ/phiên', en: '30,000 VND/session' },
      premium: { vi: '28.000đ/phiên', en: '28,000 VND/session' },
    },
  },
  {
    key: 'camera',
    label: { vi: 'Luyện phỏng vấn có camera và micro', en: 'Interview practice with camera and microphone' },
    values: {
      free: { vi: '✓', en: '✓' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'questions',
    label: { vi: 'Chọn vị trí, cấp độ; câu hỏi hành vi và kỹ thuật', en: 'Choice of role and level, behavioral and technical questions' },
    values: {
      free: { vi: '✓', en: '✓' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'resume',
    label: { vi: 'Một vài câu hỏi theo CV đã tải lên', en: 'A few questions based on your resume' },
    values: {
      free: { vi: '✓', en: '✓' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'score',
    label: { vi: 'Điểm, tóm tắt và mức theo từng tiêu chí', en: 'Score, summary and a level for each criterion' },
    values: {
      free: { vi: '✓', en: '✓' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'history',
    label: { vi: 'Lịch sử và tiến độ qua các buổi', en: 'History and progress across sessions' },
    values: {
      free: { vi: '✓', en: '✓' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'evidence',
    label: { vi: 'Câu trích, nhận xét và phần còn thiếu theo tiêu chí', en: 'Quote, comment and what is missing for each criterion' },
    values: {
      free: { vi: '—', en: '—' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'qna',
    label: { vi: 'Hỏi đáp với AI (QnA)', en: 'Questions and answers with AI (QnA)' },
    values: {
      free: { vi: '—', en: '—' },
      basic: { vi: '✓', en: '✓' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'advice',
    label: { vi: 'Điểm mạnh, việc nên sửa trước, khung trả lời tốt hơn', en: 'Strengths, what to fix first, a stronger outline' },
    values: {
      free: { vi: '—', en: '—' },
      basic: { vi: '—', en: '—' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'live',
    label: { vi: 'Phỏng vấn trực tiếp với giọng nói AI', en: 'Live interview with an AI voice' },
    values: {
      free: { vi: '—', en: '—' },
      basic: { vi: '—', en: '—' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
  {
    key: 'export',
    label: { vi: 'Xuất báo cáo PDF và DOCX', en: 'PDF and DOCX export' },
    values: {
      free: { vi: '—', en: '—' },
      basic: { vi: '—', en: '—' },
      pro: { vi: '✓', en: '✓' },
      premium: { vi: '✓', en: '✓' },
    },
  },
];

const columnGlow: Record<PricingPlanId, string> = {
  free: 'bg-background',
  basic: 'bg-emerald-50/80 dark:bg-emerald-950/25',
  pro: 'bg-sky-50/80 dark:bg-sky-950/25',
  premium: 'bg-amber-50/80 dark:bg-amber-950/25',
};

export function PricingComparisonSheet({
  language,
  billingPeriod,
  mode = 'landing',
  currentPlanTier = null,
  loadingPlanId = null,
  onSelectPlan,
  getActionLabel,
}: PricingComparisonSheetProps) {
  const displayedPlans = useMemo(() => {
    return mode === 'upgrade' ? pricingPlans.filter((p) => p.id !== 'free') : pricingPlans;
  }, [mode]);

  const localizedRows = comparisonRows.map((row) => {
    if (row.key === 'price') {
      return {
        ...row,
        label: {
          vi: billingPeriod === 'year' ? 'Giá / năm' : 'Giá / tháng',
          en: billingPeriod === 'year' ? 'Price / year' : 'Price / month',
        },
        values: {
          free: { vi: billingPeriod === 'year' ? '0đ' : '0đ', en: '0 VND' },
          basic: {
            vi: billingPeriod === 'year' ? '799.000đ' : '99.000đ',
            en: billingPeriod === 'year' ? '799,000 VND' : '99,000 VND',
          },
          pro: {
            vi: billingPeriod === 'year' ? '1.799.000đ' : '199.000đ',
            en: billingPeriod === 'year' ? '1,799,000 VND' : '199,000 VND',
          },
          premium: {
            vi: billingPeriod === 'year' ? '2.799.000đ' : '299.000đ',
            en: billingPeriod === 'year' ? '2,799,000 VND' : '299,000 VND',
          },
        },
      } as ComparisonRow;
    }

    return row;
  });

  const summaryRowKeys = new Set(['price', 'sessions', 'extra-session']);
  const mobileHighlightRows = localizedRows.filter((row) => !summaryRowKeys.has(row.key));
  const mobileSummaryRows = localizedRows.filter((row) => summaryRowKeys.has(row.key));

  return (
    <div
      className="overflow-hidden rounded-[32px] border border-border bg-card shadow-[0_24px_80px_-40px_rgba(15,23,42,0.35)]"
      data-mode={mode}
    >
      <div className="grid gap-3 p-2 sm:p-3 md:hidden">
        {displayedPlans.map((plan) => {
          const isCurrent = currentPlanTier === plan.id;
          const actionLabel =
            getActionLabel?.(plan.id as PricingPlanId, isCurrent)
            ?? pricingPlanContent[plan.id as keyof typeof pricingPlanContent]?.cta?.[language]
            ?? '';

          return (
            <div
              key={`mobile-${plan.id}`}
              className={cn(
                'overflow-hidden rounded-[24px] border border-border shadow-sm',
                columnGlow[plan.id as PricingPlanId],
                plan.id === 'pro' && 'ring-2 ring-sky-500/60',
              )}
            >
              <div className="sticky top-0 z-10 border-b border-border/70 bg-background/92 px-3 py-3 backdrop-blur">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                      {language === 'vi' ? 'Gói' : 'Plan'}
                    </div>
                    <div className="truncate text-base font-semibold text-foreground sm:text-lg">{plan.name}</div>
                    <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                      {pricingPlanContent[plan.id as keyof typeof pricingPlanContent]?.cta?.[language] ?? ''}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {plan.popular && (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                        {language === 'vi' ? 'Phổ biến' : 'Popular'}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground/70">
                        {language === 'vi' ? 'Gói hiện tại' : 'Current plan'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-3 pt-3">
                <div className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-border/70 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                  <span>{language === 'vi' ? 'Hạng mục' : 'Item'}</span>
                  <span>{language === 'vi' ? 'Giá trị' : 'Value'}</span>
                </div>
                <div className="divide-y divide-border/70 rounded-b-2xl border-x border-b border-border/70 bg-background/70">
                  {mobileSummaryRows.map((row) => (
                    <div key={`${plan.id}-${row.key}`} className={cn(
                      'grid grid-cols-[1fr_auto] items-center gap-x-3 px-2.5 py-2.5',
                      row.emphasized && 'bg-accent/5',
                    )}>
                      <span className={cn(
                        'text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground',
                        row.emphasized && 'text-foreground',
                      )}>
                        {row.label[language]}
                      </span>
                      <span className={cn(
                        'text-[13px] font-semibold text-foreground',
                        row.emphasized && 'text-base',
                      )}>
                        {row.values[plan.id as PricingPlanId][language]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-3 pt-3">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  {language === 'vi' ? 'Điểm nổi bật' : 'Highlights'}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {mobileHighlightRows.map((row) => {
                    const value = row.values[plan.id as PricingPlanId][language];
                    return (
                      <span
                        key={`${plan.id}-${row.key}`}
                        className={cn(
                          'inline-flex items-center justify-between gap-3 rounded-2xl border px-3 py-2 text-[11px] leading-5',
                          value === '✓'
                            ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-border bg-background text-foreground/80',
                        )}
                      >
                        <span className="font-medium">{row.label[language]}</span>
                        <span className="shrink-0 font-semibold">{value}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 border-t border-border/70 bg-background/80 px-3 py-3">
                <Button
                  className="w-full"
                  variant={plan.id === 'pro' ? 'accent' : 'outline'}
                  disabled={Boolean(onSelectPlan) && loadingPlanId !== null && loadingPlanId !== plan.id}
                  onClick={() => {
                    if (onSelectPlan) {
                      onSelectPlan(plan.id as PricingPlanId);
                    }
                  }}
                  asChild={!onSelectPlan}
                >
                  {onSelectPlan ? (
                    <span>
                      {loadingPlanId === plan.id ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {language === 'vi' ? 'Đang xử lý' : 'Loading'}
                        </>
                      ) : (
                        actionLabel
                      )}
                    </span>
                  ) : (
                    <Link to="/signup">
                      {loadingPlanId === plan.id ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {language === 'vi' ? 'Đang xử lý' : 'Loading'}
                        </>
                      ) : (
                        actionLabel
                      )}
                    </Link>
                  )}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-[980px] w-full border-separate border-spacing-0">
          <thead>
            <tr className="bg-muted/60">
              <th className="sticky left-0 z-20 w-[280px] border-b border-border bg-muted/95 px-5 py-4 text-left text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground backdrop-blur">
                {language === 'vi' ? 'Tính năng' : 'Features'}
              </th>
              {displayedPlans.map((plan) => {
                const isCurrent = currentPlanTier === plan.id;
                return (
                  <th
                    key={plan.id}
                    className={cn(
                      'border-b border-border px-4 py-5 text-left transition-colors',
                      columnGlow[plan.id as PricingPlanId],
                      plan.id === 'pro' && 'ring-inset ring-2 ring-sky-500/60',
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-lg font-semibold text-foreground">{plan.name}</div>
                          <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                            {pricingPlanContent[plan.id as keyof typeof pricingPlanContent]?.cta?.[language] ?? ''}
                          </div>
                        </div>
                        {plan.popular && (
                          <span className="rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                            {language === 'vi' ? 'Phổ biến' : 'Popular'}
                          </span>
                        )}
                      </div>
                      {isCurrent && (
                        <div className="inline-flex items-center gap-1 rounded-full bg-foreground/5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/70">
                          <Sparkles className="h-3.5 w-3.5" />
                          {language === 'vi' ? 'Gói hiện tại' : 'Current plan'}
                        </div>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {localizedRows.map((row) => (
              <tr key={row.key} className={row.emphasized ? 'bg-accent/5' : ''}>
                <th scope="row" className="sticky left-0 z-10 border-b border-border bg-card px-5 py-4 text-left text-sm font-medium text-foreground">
                  {row.label[language]}
                </th>
                {displayedPlans.map((plan) => {
                  const value = row.values[plan.id as PricingPlanId][language];
                  const isFeature = value === '✓';
                  const isMissing = value === '—';
                  return (
                    <td
                      key={`${row.key}-${plan.id}`}
                      className={cn(
                        'border-b border-border px-4 py-4 text-sm text-foreground/80',
                        row.emphasized && 'font-semibold text-foreground',
                        columnGlow[plan.id as PricingPlanId],
                      )}
                    >
                      <span
                        className={cn(
                          'inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm',
                          isFeature && 'bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-300',
                          isMissing && 'text-muted-foreground',
                        )}
                      >
                        {isFeature ? <CheckCircle2 className="h-4 w-4" /> : value}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-muted/40">
              <td className="sticky left-0 z-10 border-t border-border bg-muted/95 px-5 py-5 text-left text-xs uppercase tracking-[0.18em] text-muted-foreground backdrop-blur">
                {language === 'vi' ? 'Thanh toán' : 'Checkout'}
              </td>
              {displayedPlans.map((plan) => {
                const isCurrent = currentPlanTier === plan.id;
                const actionLabel =
                  getActionLabel?.(plan.id as PricingPlanId, isCurrent)
                  ?? pricingPlanContent[plan.id as keyof typeof pricingPlanContent]?.cta?.[language]
                  ?? '';
                const buttonContent = loadingPlanId === plan.id
                  ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {language === 'vi' ? 'Đang xử lý' : 'Loading'}
                      </>
                    )
                  : (
                      <>
                        {actionLabel}
                      </>
                    );

                return (
                  <td
                    key={`cta-${plan.id}`}
                    className={cn(
                      'border-t border-border px-4 py-5',
                      columnGlow[plan.id as PricingPlanId],
                    )}
                  >
                    <Button
                      className="w-full"
                      variant={plan.id === 'pro' ? 'accent' : 'outline'}
                      disabled={Boolean(onSelectPlan) && loadingPlanId !== null && loadingPlanId !== plan.id}
                      onClick={() => {
                        if (onSelectPlan) {
                          onSelectPlan(plan.id as PricingPlanId);
                        }
                      }}
                      asChild={!onSelectPlan}
                    >
                      {onSelectPlan ? (
                        <span>{buttonContent}</span>
                      ) : (
                        <Link to="/signup">{buttonContent}</Link>
                      )}
                    </Button>
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
