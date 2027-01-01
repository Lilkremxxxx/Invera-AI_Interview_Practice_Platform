import { Link } from 'react-router-dom';

import { useLanguage } from '@/contexts/LanguageContext';
import type { SessionOut } from '@/lib/api';
import { levels, roleLabelMap } from '@/lib/mock-data';
import { cn } from '@/lib/utils';

const columns = 'sm:grid-cols-[minmax(0,1fr)_8rem_10rem] lg:grid-cols-[minmax(0,1fr)_7rem_11rem_14rem]';

/** One line for each session: what it was, when, where it stands, and its score drawn to scale. */
export function SessionRows({ sessions }: { sessions: SessionOut[] }) {
  const { language } = useLanguage();
  const vi = language === 'vi';
  const copy = vi
    ? { role: 'Vị trí', date: 'Ngày', status: 'Trạng thái', score: 'Điểm', questions: 'câu hỏi', completed: 'Hoàn thành', waiting: 'Đợi AI chấm điểm', inProgress: 'Đang thực hiện', notScored: 'Không có điểm' }
    : { role: 'Role', date: 'Date', status: 'Status', score: 'Score', questions: 'questions', completed: 'Completed', waiting: 'Waiting for AI grading', inProgress: 'In progress', notScored: 'Not scored' };

  return (
    <div>
      <div aria-hidden className={cn('hidden gap-x-6 px-3 pb-2 text-sm text-muted-foreground sm:grid', columns)}>
        <span>{copy.role}</span>
        <span>{copy.date}</span>
        <span className="hidden lg:block">{copy.status}</span>
        <span>{copy.score}</span>
      </div>
      <ul className="divide-y divide-border border-y border-border">
        {sessions.map((session) => {
          const finished = session.status === 'COMPLETED';
          const score = session.avg_score;
          const waiting = finished && score != null && !session.evaluation_report;
          const status = !finished ? copy.inProgress : waiting ? copy.waiting : copy.completed;
          const date = new Date(session.created_at).toLocaleDateString(vi ? 'vi-VN' : 'en-US');
          const details = [
            levels.find(({ id }) => id === session.level)?.name[language] ?? session.level,
            `${session.question_count ?? 0} ${copy.questions}`,
            session.mode === 'live' ? 'Live session' : session.mode === 'camera' ? 'Camera' : vi ? 'Văn bản' : 'Text',
          ];
          return (
            <li key={session.id}>
              <Link
                to={`/app/sessions/${session.id}`}
                className={cn(
                  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 rounded-lg px-3 py-4 hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  columns,
                )}
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-foreground">{roleLabelMap[session.role]?.[language] ?? session.role}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{details.join(', ')}</span>
                  <span className="mt-0.5 block text-sm tabular-nums text-muted-foreground sm:hidden">{date}</span>
                  <span className={cn('mt-1 block text-sm lg:hidden', finished && !waiting ? 'sr-only' : 'font-medium text-foreground')}>{status}</span>
                </span>
                <span className="hidden text-sm tabular-nums text-foreground sm:block">{date}</span>
                <span aria-hidden className={cn('hidden text-sm lg:block', finished && !waiting ? 'text-muted-foreground' : 'font-medium text-foreground')}>{status}</span>
                <span className="flex items-center justify-end gap-3 sm:justify-start">
                  {score != null && (
                    <span aria-hidden className="hidden h-2.5 flex-1 rounded-full bg-muted sm:block">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${score * 10}%` }} />
                    </span>
                  )}
                  {score != null ? (
                    <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                      <span className="text-xl font-bold text-foreground">{score.toFixed(1)}</span>/10
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">{finished ? copy.notScored : '–'}</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
