import { ChevronRight, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import EvaluationReport from '@/components/feedback/EvaluationReport';
import type { SessionDetail } from '@/lib/api';
import type { ReviewCopy } from './copy';
import { ReviewSection } from './ReviewSection';

export function ReportSection({ session, copy }: { session: SessionDetail; copy: ReviewCopy }) {
  if (session.status !== 'COMPLETED') return null;

  const planLink = session.evaluation_report && session.practice_plan && (
    <Link
      to={`/app/plan?session_id=${session.id}`}
      className="inline-flex min-h-11 items-center gap-1 rounded-md font-medium text-teal-800 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-accent"
    >
      {copy.viewPlan}
      <ChevronRight className="h-4 w-4" aria-hidden />
    </Link>
  );

  return (
    <ReviewSection title={copy.report} action={planLink}>
      {session.evaluation_report ? (
        <EvaluationReport report={session.evaluation_report} />
      ) : (
        <div role="status" className="flex gap-3 rounded-xl border border-border bg-card p-6">
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 text-foreground motion-safe:animate-spin" aria-hidden />
          <div>
            <p className="font-semibold text-foreground">{copy.reportPendingTitle}</p>
            <p className="text-sm text-muted-foreground">{copy.reportPendingBody}</p>
          </div>
        </div>
      )}
    </ReviewSection>
  );
}
