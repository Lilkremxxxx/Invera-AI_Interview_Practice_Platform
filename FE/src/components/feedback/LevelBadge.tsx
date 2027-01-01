import { CircleAlert, CircleCheck, CircleMinus } from 'lucide-react';

import type { FeedbackAssessment } from '@/lib/feedback';
import { cn } from '@/lib/utils';

const LEVELS = {
  strong: { vi: 'Tốt', en: 'Strong', Icon: CircleCheck, tone: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' },
  mixed: { vi: 'Trung bình', en: 'Mixed', Icon: CircleMinus, tone: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' },
  weak: { vi: 'Yếu', en: 'Weak', Icon: CircleAlert, tone: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200' },
};

/** Level as icon, word and colour, so it reads without the colour. */
export function LevelBadge({ level, language, count }: {
  level: NonNullable<FeedbackAssessment>;
  language: 'vi' | 'en';
  count?: number;
}) {
  const { Icon, tone } = LEVELS[level];
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', tone)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {LEVELS[level][language]}
      {count !== undefined && <span className="tabular-nums">{count}</span>}
    </span>
  );
}
