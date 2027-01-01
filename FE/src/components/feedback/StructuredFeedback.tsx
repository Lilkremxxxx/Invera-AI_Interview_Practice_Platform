import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  ListChecks,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { parseStructuredFeedback, type ParsedFeedback } from '@/lib/feedback';
import { LevelBadge } from './LevelBadge';

interface StructuredFeedbackProps {
  feedback: string | ParsedFeedback;
  /** For pages that already list the criteria, with the upgrade line, somewhere else. */
  hideCriteria?: boolean;
  className?: string;
}

const sectionCopy = {
  vi: {
    strengths: 'Điểm tốt',
    gaps: 'Thiếu / còn yếu',
    summary: 'Tóm tắt',
    improvements: 'Ưu tiên cải thiện',
    outline: 'Khung trả lời tốt hơn',
    followUp: 'Câu hỏi follow-up',
    missing: 'Thiếu',
    quote: 'Trích dẫn',
    noFeedback: 'Chưa có phản hồi chi tiết.',
  },
  en: {
    strengths: 'Strengths',
    gaps: 'Gaps',
    summary: 'Summary',
    improvements: 'Priority improvements',
    outline: 'Stronger answer outline',
    followUp: 'Follow-up questions',
    missing: 'Missing',
    quote: 'Quote',
    noFeedback: 'No detailed feedback yet.',
  },
};

function FeedbackListCard({
  title,
  items,
  icon,
  toneClass,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  toneClass: string;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className={cn('rounded-2xl border p-4 md:p-5', toneClass)}>
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
        {icon}
        <span>{title}</span>
      </div>
      <ul className="space-y-2 text-sm leading-6 text-foreground/90">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current opacity-70" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StructuredFeedback({ feedback, hideCriteria = false, className }: StructuredFeedbackProps) {
  const parsed = typeof feedback === 'string' ? parseStructuredFeedback(feedback) : feedback;
  const copy = sectionCopy[parsed.language];

  if (!parsed.isStructured) {
    return (
      <div className={cn('rounded-2xl border bg-muted/30 p-4 text-sm leading-7 text-foreground/90', className)}>
        {parsed.fallbackParagraphs.length > 0 ? parsed.fallbackParagraphs.map((paragraph, index) => (
          <p key={index} className={cn(index > 0 && 'mt-3')}>
            {paragraph}
          </p>
        )) : (
          <p>{copy.noFeedback}</p>
        )}
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {parsed.summary && (
        <div className="rounded-2xl border border-accent/30 bg-accent/5 p-4 md:p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-teal-800 dark:text-accent">
            <Sparkles className="h-4 w-4" />
            <span>{parsed.language === 'vi' ? 'Tóm tắt nhanh' : 'Quick summary'}</span>
          </div>
          <ul className="space-y-2 text-sm leading-7 text-foreground">
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current opacity-70" />
              <span><strong>{copy.summary}:</strong> {parsed.summary}</span>
            </li>
            {parsed.summaryGaps && (
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current opacity-70" />
                <span><strong>{copy.gaps}:</strong> {parsed.summaryGaps}</span>
              </li>
            )}
          </ul>
        </div>
      )}

      {parsed.warnings.map((warning) => (
        <p key={warning} className="flex gap-2 rounded-xl border border-border bg-card p-4 text-sm font-medium leading-6 text-foreground">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-warning" aria-hidden />
          {warning}
        </p>
      ))}

      {!hideCriteria && parsed.criteria.length > 0 && (
        <div className="rounded-2xl border bg-card/80 p-4 md:p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
            <Target className="h-4 w-4 text-accent" />
            <span>{parsed.language === 'vi' ? 'Tiêu chí chấm' : 'Scoring criteria'}</span>
          </div>
          <div className="grid gap-3">
            {parsed.criteria.map((criterion, index) => (
              <div
                key={`${criterion.title}-${index}`}
                className="rounded-xl border border-border/70 bg-background/80 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">{criterion.title}</p>
                  {criterion.assessment && <LevelBadge level={criterion.assessment} language={parsed.language} />}
                </div>
                {criterion.quote && (
                  <blockquote className="mb-3 rounded-lg border-l-4 border-accent/50 bg-accent/5 px-3 py-2 text-sm italic leading-6 text-foreground/85">
                    <span className="not-italic font-medium text-foreground">{copy.quote}:</span> {criterion.quote}
                  </blockquote>
                )}
                {criterion.evidence && (
                  <p className="text-sm leading-6 text-foreground/90">{criterion.evidence}</p>
                )}
                {criterion.missing && (
                  <div className="mt-3 rounded-lg border border-dashed border-border/70 bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{copy.missing}:</span> {criterion.missing}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <FeedbackListCard
          title={copy.strengths}
          items={parsed.strengths}
          icon={<CheckCircle2 className="h-4 w-4 text-success" />}
          toneClass="border-success/20 bg-success/5"
        />
        <FeedbackListCard
          title={copy.gaps}
          items={parsed.gaps}
          icon={<AlertCircle className="h-4 w-4 text-warning" />}
          toneClass="border-warning/20 bg-warning/5"
        />
        <FeedbackListCard
          title={copy.improvements}
          items={parsed.improvements}
          icon={<TrendingUp className="h-4 w-4 text-accent" />}
          toneClass="border-accent/20 bg-accent/5"
        />
        <FeedbackListCard
          title={copy.outline}
          items={parsed.betterOutline}
          icon={<ListChecks className="h-4 w-4 text-info" />}
          toneClass="border-info/20 bg-info/5"
        />
      </div>

      <FeedbackListCard
        title={copy.followUp}
        items={parsed.followUp}
        icon={<CircleHelp className="h-4 w-4 text-foreground" />}
        toneClass="border-border bg-muted/30"
      />

      {!hideCriteria && parsed.upgradeHint && <p className="text-sm text-muted-foreground">{parsed.upgradeHint}</p>}
    </div>
  );
}
