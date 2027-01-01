import type { SessionDetail } from '@/lib/api';
import type { ReviewCopy } from './copy';
import { overallScore, type ReviewState } from './review-model';

export function ScoreSummary({ session, state, copy }: { session: SessionDetail; state: ReviewState; copy: ReviewCopy }) {
  const { value, scored, total } = overallScore(session);
  const answered = session.question_count ? `${total}/${session.question_count}` : total;
  const facts = [
    [copy.answered, answered],
    [copy.scored, `${scored}/${total}`],
    [copy.mode, session.mode],
  ];

  return (
    <div className="grid gap-6 rounded-2xl bg-sidebar p-6 text-sidebar-foreground sm:grid-cols-[auto_1fr] sm:items-center sm:gap-12 sm:p-8">
      <div>
        <p className="text-sm">{copy.averageScore}</p>
        <p data-testid="overall-score" className="mt-1 text-white">
          {value == null ? (
            <span className="text-2xl font-semibold">{state === 'partial' ? copy.notScored : copy.noScore}</span>
          ) : (
            <>
              <span className="text-6xl font-extrabold tabular-nums tracking-tight">{value.toFixed(1)}</span>
              <span className="ml-2 text-base">/ 10</span>
            </>
          )}
        </p>
        {value != null && scored < total && <p className="mt-2 text-sm">{copy.provisional}</p>}
      </div>
      <dl className="grid grid-cols-3 gap-4 border-t border-sidebar-border pt-6 sm:border-l sm:border-t-0 sm:pl-12 sm:pt-0">
        {facts.map(([label, fact]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm">{label}</dt>
            <dd className="text-xl font-semibold capitalize tabular-nums text-white">{fact}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
