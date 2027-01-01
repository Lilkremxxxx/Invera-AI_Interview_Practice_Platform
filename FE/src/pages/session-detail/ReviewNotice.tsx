import { CircleAlert, Loader2, MessageSquareText } from 'lucide-react';

import type { ReviewCopy } from './copy';
import type { ReviewState, ReviewTurn } from './review-model';

/** One line on why the page is not complete. Nothing when it is. */
export function ReviewNotice({ state, turns, copy }: { state: ReviewState; turns: ReviewTurn[]; copy: ReviewCopy }) {
  const count = (status: ReviewTurn['status']) => turns.filter((turn) => !turn.isFollowUp && turn.status === status).length;
  const failed = count('failed');
  const notices = [
    state === 'empty' && { Icon: MessageSquareText, title: copy.emptyTitle, body: copy.emptyBody },
    state === 'scoring' && { Icon: Loader2, title: copy.scoringTitle(count('pending')), body: copy.scoringBody, spin: true },
    failed > 0 && { Icon: CircleAlert, title: copy.partialTitle(failed), body: copy.partialBody },
  ].filter((notice) => !!notice);

  return (
    <div role="status" className="space-y-3 empty:hidden">
      {notices.map(({ Icon, title, body, spin }) => (
        <div key={title} className="flex gap-3 rounded-xl border border-border bg-card p-4">
          <Icon className={`mt-0.5 h-5 w-5 shrink-0 text-foreground ${spin ? 'motion-safe:animate-spin' : ''}`} aria-hidden />
          <div>
            <p className="font-semibold text-foreground">{title}</p>
            <p className="text-sm text-muted-foreground">{body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
